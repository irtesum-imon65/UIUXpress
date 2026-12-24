"use strict";
// Account approvals, analytics, feedback and complaint tickets.

function Approvals({ db, change }) {
  return jsx(Page, {
    title: "Account approvals",
    children: db.applications.map(a => jsxs("article", {
      className: "panel",
      children: [jsxs("h3", {
        children: [a.name, " \xB7 ", a.role, " \xB7 ", a.status]
      }), jsxs("p", {
        children: [a.shop, " ", a.days, " ", a.capacity && a.capacity + " portions", " ", a.contact, " ", a.sid, " ", a.reason]
      }), a.status === "Pending" && jsx("div", {
        className: "actions",
        children: ["Approve", "Reject"].map(b => jsx(Btn, {
          kind: b === "Reject" ? "soft" : "",
          onClick: () => {
            let reason = b === "Reject" ? prompt("Reason") : "";
            if (b === "Reject" && !reason) return;
            change(d => {
              let app = d.applications.find(x => x.id === a.id);
              if (app.status !== "Pending") return;
              app.reason = reason;
              app.status = reason ? "Rejected" : "Approved";
              if (!reason && a.role === owner) {
                app.shopId = d.shops.length;
                d.shops.push({
                  id: app.shopId,
                  name: a.shop,
                  seller: a.name,
                  active: true,
                  image: a.image || "biryani",
                  kitchen: a.kitchen,
                  location: a.location || "Cafeteria",
                  description: a.description || "New campus shop"
                });
              }
            });
          },
          children: b
        }, b))
      })]
    }, a.id))
  });
}
function Analytics({
  list,
  db
}) {
  const group = (rows, label, weight = () => 1) => {
    const counts = new Map();
    for (const row of rows) {
      const key = label(row);
      counts.set(key, (counts.get(key) || 0) + weight(row));
    }
    return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 6);
  };
  const delivered = list.filter(o => o.status === "Delivered");
  const closed = list.filter(finished);
  let charts = [["Sales by day (BDT)", group(closed, o => day(o.date), o => o.total - o.fee)], ["Busiest hours", group(list, o => String(new Date(o.date + 21600000).getUTCHours()).padStart(2, "0") + ":00")], ["Best sellers", group(closed.flatMap(o => o.items), i => i.name, i => i.qty)], ["Runner deliveries", group(delivered, o => o.assigned)], ["Order status", group(list, o => o.status)], ["Complaints by type", group(db.tickets.filter(t => list.some(o => o.id === t.order)), t => t.category)]];
  return jsx("section", {
    className: "stats",
    children: charts.map(([title, rows]) => jsxs("article", {
      className: "panel",
      children: [jsx("h3", {
        children: title
      }), rows.length ? rows.map(([label, n]) => jsxs("div", {
        className: "bar",
        children: [jsxs("div", {
          className: "line",
          children: [jsx("small", {
            children: label
          }), jsx("b", {
            children: n
          })]
        }), jsx("progress", {
          max: rows[0][1] || 1,
          value: n
        })]
      }, label)) : jsx("p", {
        children: "No records in this period."
      })]
    }, title))
  });
}
function Feedback({
  id,
  rate
}) {
  let {
      db,
      role,
      change,
      modal,
      go
    } = useApp(),
    o = db.orders.find(x => x.id === id);
  let [image, set] = useState();
  function submit(e) {
    let v = values(e);
    if (change(d => {
      if (rate) Object.assign(d.orders.find(x => x.id === id), {
        rating: +v.shop,
        runnerRating: +v.runner || 0,
        feedback: v.description
      });else {
        let ticket = "T-" + (101 + d.tickets.length);
        d.tickets.unshift({
          ...v,
          id: ticket,
          order: id,
          image,
          status: "Submitted"
        });
        notify(d, admin, ticket + " submitted", id);
      }
    })) {
      go(rate ? "Orders" : "Tickets");
    }
  }
  return jsx(Sheet, {
    title: (rate ? "Review " : "Report ") + id,
    children: rate && o.rating ? jsxs("p", {
      children: ["Shop \u2605", o.rating, " ", o.runnerRating ? " · Runner ★" + o.runnerRating : "", jsx("br", {}), o.feedback]
    }) : jsxs("form", {
      onSubmit: submit,
      children: [rate ? jsxs(Fragment, {
        children: [jsx(Field, {
          name: "shop",
          label: "Shop",
          options: stars
        }), !o.pickup && jsx(Field, {
          name: "runner",
          label: "Runner",
          options: stars
        })]
      }) : jsxs(Fragment, {
        children: [jsx(Field, {
          name: "item",
          label: "Item",
          options: o.items.map(i => i.name)
        }), jsx(Field, {
          label: "Category",
          name: "category",
          options: ["Packaging", "Food quality", "Hygiene concern", "Incorrect order", "Missing item", "Late delivery", "Payment issue", "Runner behaviour", "Other"]
        }), jsx(Field, {
          label: "Preferred resolution",
          name: "resolution",
          options: ["Replacement", "Refund review", "Investigation"]
        }), jsx(Field, {
          type: "file",
          accept: "image/*",
          label: "Evidence",
          onChange: e => upload(e.target.files[0], set)
        }), image && jsx("img", {
          src: image
        })]
      }), jsx(Field, {
        name: "description",
        label: "Describe your experience",
        required: !rate
      }), jsx(Btn, {
        children: "Submit"
      })]
    })
  });
}
function Tickets() {
  let {
    db,
    role,
    change
  } = useApp();
  return jsxs(Page, {
    title: "Complaint tickets",
    children: [!db.tickets.length && jsx(Empty, {
      children: "Report issues from a completed order."
    }), db.tickets.map(t => jsxs("article", {
      className: "panel",
      children: [jsxs("h3", {
        children: [t.id, " \xB7 ", t.order, " \xB7 ", t.status]
      }), jsxs("p", {
        children: [t.item, " \xB7 ", t.category, " \xB7 ", t.resolution]
      }), jsx("p", {
        children: t.description
      }), t.image && jsx("img", {
        width: "170",
        src: t.image
      }), jsx("p", {
        children: t.response
      }), role === admin && jsxs("form", {
        onSubmit: e => {
          let v = values(e);
          change(d => {
            Object.assign(d.tickets.find(x => x.id === t.id), v);
            notify(d, student, t.id + " " + v.status, t.order);
          });
        },
        children: [jsx(Field, {
          name: "status",
          label: "Status",
          defaultValue: t.status,
          options: ["Submitted", "Under review", "Investigating", "Resolved", "Closed"]
        }), jsx(Field, {
          label: "Reply",
          name: "response",
          defaultValue: t.response,
          required: true
        }), jsx(Btn, {
          children: "Update ticket"
        })]
      })]
    }, t.id))]
  });
}
