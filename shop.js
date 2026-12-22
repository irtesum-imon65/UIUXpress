"use strict";
// Shop forms, inventory, kitchen queue, order cards and chat.

// Manage
function BusinessForm({
  mode,
  id
}) {
  let {
    db,
    change,
    modal,
    shop,
    go
  } = useApp();
  let item = mode === "item",
    application = ["runner", "seller", "outlet"].includes(mode),
    run = mode === "runner";
  let old = (item ? db.items : db.shops).find(x => x.id === id) || {};
  let [image, setImage] = useState(old.image);
  function submit(e) {
    let v = values(e);
    if (change(d => {
      if (application) {
        d.applications.unshift({
          ...v,
          id: Date.now(),
          image,
          role: run ? runner : owner,
          kitchen: mode === "seller",
          status: "Pending"
        });
        return;
      }
      if (item) {
        let data = {
          ...v,
          price: +v.price,
          stock: +v.stock,
          minutes: +v.minutes,
          cat: +v.cat,
          shop,
          image: image || images[v.cat],
          veg: !!v.veg,
          special: !!v.special
        };
        if (id == null) d.items.push({
          ...data,
          id: Date.now()
        });else Object.assign(d.items.find(x => x.id === id), data);
      } else {
        let data = {
          ...v,
          image: image || "rice",
          kitchen: !!v.kitchen
        };
        if (old.km) data.km = Number(v.km);
        if (id == null) d.shops.push({
          ...data,
          id: d.shops.length,
          active: true
        });else Object.assign(d.shops[id], data);
      }
    })) {
      if (application) modal("pending");else modal(null);
    }
  }
  return jsx(Sheet, {
    title: application ? run ? "Runner application" : "Seller application" : (id == null ? "Add " : "Edit ") + (item ? "menu item" : "shop"),
    children: jsxs("form", {
      onSubmit: submit,
      children: [jsx(Field, {
        label: application ? "Your name" : item ? "Item name" : "Shop name",
        name: "name",
        required: true,
        defaultValue: old.name
      }), application && jsxs(Fragment, {
        children: [jsx(Field, {
          name: "sid",
          label: "Student or staff ID",
          required: true
        }), jsx(Field, {
          name: "contact",
          label: "Contact",
          required: true
        }), !run && jsxs(Fragment, {
          children: [jsx(Field, {
            name: "shop",
            label: "Business name",
            required: true
          }), jsx(Field, {
            label: "Selling days",
            name: "days"
          }), jsx(Field, {
            label: "Daily capacity",
            name: "capacity",
            type: "number",
            min: "1"
          })]
        })]
      }), item ? jsxs(Fragment, {
        children: [jsx(Field, {
          name: "cat",
          label: "Category",
          options: categories.map((label, value) => ({
            label,
            value
          })),
          defaultValue: old.cat
        }), [["price", "Price (৳)"], ["stock", "Available portions"], ["minutes", "Preparation (min)"]].map(([k, l]) => jsx(Field, {
          name: k,
          label: l,
          required: true,
          type: "number",
          min: k === "stock" ? 0 : 1,
          defaultValue: old[k]
        }, k)), jsx(Field, {
          label: "Ingredients",
          name: "ingredients",
          defaultValue: old.ingredients
        }), jsx(Field, {
          label: "Allergens",
          name: "allergens",
          defaultValue: old.allergens
        }), jsx(Field, {
          label: "Preorder deadline (Dhaka)",
          type: "datetime-local",
          name: "deadline",
          defaultValue: old.deadline
        }), jsx(Field, {
          label: "Pickup / delivery window",
          name: "window",
          defaultValue: old.window
        }), jsxs("label", {
          children: [jsx("input", {
            type: "checkbox",
            name: "veg",
            defaultChecked: old.veg
          }), " ", "Vegetarian"]
        }), jsxs("label", {
          children: [jsx("input", {
            type: "checkbox",
            name: "special",
            defaultChecked: old.special
          }), " ", "Today\u2019s special"]
        })]
      }) : !run && jsxs(Fragment, {
        children: [jsx(Field, {
          label: "Description and cuisine",
          name: "description",
          defaultValue: old.description
        }), jsx(Field, {
          label: "Pickup zone",
          name: "location",
          defaultValue: old.location || "Cafeteria",
          options: old.km ? [old.location] : zones
        }), old.km > 0 && jsx(Field, {
          label: "Estimated distance to UIU (km)",
          name: "km",
          type: "number",
          min: "0.1",
          step: "0.1",
          defaultValue: old.km,
          required: true
        }), !application && !old.km && jsxs("label", {
          children: [jsx("input", {
            type: "checkbox",
            name: "kitchen",
            defaultChecked: old.kitchen
          }), " ", "Student kitchen"]
        })]
      }), !run && jsxs(Fragment, {
        children: [jsx(Field, {
          label: "Cover photo",
          type: "file",
          accept: "image/*",
          onChange: e => upload(e.target.files[0], setImage)
        }), image && jsx(Photo, {
          id: image
        })]
      }), jsx(Btn, {
        children: application ? "Send application" : "Save changes"
      })]
    })
  });
}
function Management({
  page
}) {
  let {
    db,
    shop,
    change,
    modal
  } = useApp();
  if (page === "Approvals") return jsx(Approvals, { db, change });
  let item = page === "Inventory",
    mode = item ? "item" : "shop",
    list = item ? db.items.filter(i => i.shop === shop) : db.shops;
  return jsx(Page, {
    title: page,
    action: jsxs(Btn, {
      onClick: () => modal({
        mode
      }),
      children: ["Add ", mode]
    }),
    children: list.map(i => jsxs("article", {
      className: "panel line wrap",
      children: [jsx(Photo, {
        id: i.image
      }), jsxs("div", {
        className: "grow",
        children: [jsx("h3", {
          children: i.name
        }), item ? "৳" + i.price + " · " + i.stock + " left" : i.location]
      }), jsx(Btn, {
        kind: "soft",
        onClick: () => modal({
          mode,
          id: i.id
        }),
        children: "Edit"
      }), jsx(Btn, {
        onClick: () => change(d => {
          if (!item) {
            d.shops[i.id].active = !i.active;
            return;
          }
          let x = d.items.find(x => x.id === i.id);
          if (x.stock) {
            x.previous = x.stock;
            x.stock = 0;
          } else x.stock = x.previous || 1;
        }),
        children: item ? i.stock ? "Mark sold out" : "Restock" : i.active ? "Deactivate" : "Activate"
      }), item && jsx("button", {
        onClick: () => {
          if (confirm("Remove item?")) change(d => {
            d.items = d.items.filter(x => x.id !== i.id);
            d.cart = d.cart.filter(x => x.id !== i.id);
          });
        },
        children: "Remove"
      })]
    }, i.id))
  });
}
// Tracking
function visible(db, role, shop) {
  return db.orders.filter(o => role === admin || role === owner && o.shop === shop || role === student && !o.sample || role.startsWith(runner) && !o.pickup && (o.assigned === role || o.status === "Ready" && !o.assigned));
}
function Orders() {
  let {
    db,
    role,
    shop,
    modal,
    change
  } = useApp();
  let [tab, set] = useState("All"),
    [from, start] = useState("Cafeteria"),
    [to, end] = useState(zones[0]);
  let running = role.startsWith(runner),
    online = db.online[role] !== false;
  let score = o => Number(zoneFor(o.destination) === to) + Number((o.origin || db.shops[o.shop].location) === from);
  let list = visible(db, role, shop).filter(o => tab === "All" || tab === o.status || tab === "Active" && live(o) || tab === "History" && !live(o));
  if (running) list = list.filter(o => o.assigned || online).sort((a, b) => score(b) - score(a));
  let completed = db.orders.filter(o => o.assigned === role && finished(o)),
    ratings = completed.filter(o => o.runnerRating);
  return jsxs(Page, {
    title: running ? "Delivery tasks" : role === owner ? "Kitchen queue" : "Orders",
    children: [running && jsxs("article", {
      className: "panel",
      children: [jsxs("div", {
        className: "line",
        children: [jsxs("h3", {
          children: [completed.length, " deliveries \xB7 \u2605", " ", ratings.length ? (ratings.reduce((a, o) => a + o.runnerRating, 0) / ratings.length).toFixed(1) : "New"]
        }), jsx(Btn, {
          onClick: () => change(d => d.online[role] = !online),
          children: online ? "Online" : "Offline"
        })]
      }), jsxs("div", {
        className: "columns",
        children: [jsx(Field, {
          label: "Starting from",
          options: zones,
          value: from,
          onChange: e => start(e.target.value)
        }), jsx(Field, {
          label: "Heading to",
          options: zones,
          value: to,
          onChange: e => end(e.target.value)
        })]
      }), jsx("small", {
        children: "Matching requests appear first. Go online to handle tasks."
      })]
    }), jsx(Steps, {
      options: role === owner ? ["All", "Placed", "Accepted", "Preparing", "Ready", "History"] : ["All", "Active", "History"],
      choose: set,
      current: tab
    }), list.map(o => jsxs("button", {
      className: "panel full",
      onClick: () => modal({
        order: o.id
      }),
      children: [jsxs("div", {
        className: "line",
        children: [jsxs("strong", {
          children: [o.id, " \xB7 ", db.shops[o.shop].name]
        }), jsx("b", {
          className: "badge",
          children: o.status
        })]
      }), jsxs("p", {
        children: [o.items.map(i => i.qty + " × " + i.name).join(", "), " \xB7 \u09F3", o.total]
      }), jsxs("small", {
        children: [o.pickup ? "Pickup" : "Delivery", " \xB7 ", o.destination, " \xB7", " ", o.slot === "ASAP" ? "ASAP" : clock(+o.slot), " ", running && " · " + (score(o) === 2 ? "On your route · " : "") + minutes(tripFor(o, db.shops).seconds) + " · Earn ৳" + rewardFor(o)]
      })]
    }, o.id)), !list.length && jsx(Empty, {
      children: "No orders here yet."
    })]
  });
}
function Ticket({
  id
}) {
  let {
      db,
      role,
      change,
      modal,
      go
    } = useApp(),
    o = db.orders.find(x => x.id === id);
  if (!o) return null;
  let sequence = flow(o),
    next = sequence[sequence.indexOf(o.status) + 1];
  let ahead = db.orders.filter(x => x.shop === o.shop && x.date < o.date && ["Placed", "Accepted", "Preparing"].includes(x.status)).length;
  function advance(state) {
    let reason = state === "Rejected" ? prompt("Reason for rejection") : null;
    if (state === "Rejected" && !reason) return;
    change(d => transition(d, id, state, role, reason));
  }
  let action = next && live(o) && (role === owner && ["Placed", "Accepted", "Preparing", ...(o.pickup ? ["Ready"] : [])].includes(o.status) || role.startsWith(runner) && !o.pickup);
  return jsxs(Sheet, {
    title: "Order details",
    children: [jsxs("div", {
      className: "ticket",
      children: [jsxs("div", {
        className: "line",
        children: [jsx("strong", {
          children: "UIU EXPRESS"
        }), o.pickup ? "Pickup" : "Delivery"]
      }), jsx("h1", {
        children: id
      }), jsxs("b", {
        children: [o.status, " ", o.reason]
      }), jsxs("p", {
        children: [db.shops[o.shop].name, " \xB7 ", o.destination]
      }), ["Placed", "Accepted", "Preparing"].includes(o.status) && jsxs("small", {
        children: [ahead, " ahead \xB7 Estimated", " ", Math.max(...o.items.map(i => i.minutes)) + ahead * 3, " min"]
      })]
    }), !o.pickup && !o.sample && (live(o) || finished(o)) && (!role.startsWith(runner) || o.assigned === role) && jsxs(Btn, {
      onClick: () => go("Track", o.id),
      children: [jsx(Route, {
        size: 18
      }), "Track delivery"]
    }), live(o) && jsx("div", {
      className: "track",
      children: sequence.map((s, i) => jsx("span", {
        className: i <= sequence.indexOf(o.status) ? "done" : "",
        children: s
      }, s))
    }), !o.pickup && (live(o) || finished(o)) && jsx(OrderMap, {
      order: o
    }), jsxs("p", {
      children: [o.name, " \xB7 ", o.phone, " \xB7 ", o.slot === "ASAP" ? "ASAP" : clock(+o.slot), " ", o.assigned && " · " + o.assigned]
    }), o.items.map(i => jsxs("div", {
      className: "line",
      children: [i.qty, " \xD7 ", i.name, jsxs("b", {
        children: ["\u09F3", i.price * i.qty]
      })]
    }, i.id)), jsx("p", {
      children: o.note
    }), o.rating && jsxs("p", {
      children: ["Shop \u2605", o.rating, " \xB7 ", o.feedback]
    }), jsxs("small", {
      children: ["Delivery \u09F3", o.fee, o.km && !o.pickup ? " · ~" + o.km + " km" : "", " \xB7 Discount \u09F3", o.discount, " \xB7 ", o.method]
    }), jsxs("h3", {
      children: ["Total \u09F3", o.total]
    }), jsxs("div", {
      className: "actions",
      children: [action && jsx(Btn, {
        onClick: () => advance(next),
        children: {
          Accepted: "Accept order",
          Preparing: "Start preparing",
          Ready: "Mark ready",
          Collected: "Confirm collection",
          Assigned: "Accept delivery"
        }[next] || next
      }), o.status === "Placed" && role === owner && jsx(Btn, {
        kind: "soft",
        onClick: () => advance("Rejected"),
        children: "Reject"
      }), o.status === "Placed" && role === student && jsx(Btn, {
        kind: "soft",
        onClick: () => advance("Cancelled"),
        children: "Cancel order"
      }), role !== admin && !o.sample && (role === student || role === owner || o.assigned === role) && jsxs(Btn, {
        kind: "soft",
        onClick: () => modal({
          chat: id
        }),
        children: [jsx(MessageCircle, {}), "Chat"]
      }), role === student && finished(o) && jsxs(Fragment, {
        children: [jsx(Btn, {
          onClick: () => modal({
            rate: id
          }),
          children: o.rating ? "View rating" : "Rate order"
        }), jsx(Btn, {
          kind: "soft",
          onClick: () => modal({
            report: id
          }),
          children: "Report issue"
        })]
      })]
    })]
  });
}
function Chat({
  id,
  recipient
}) {
  let {
      db,
      role,
      change,
      modal
    } = useApp(),
    o = db.orders.find(x => x.id === id);
  let people = [student, owner, o.assigned].filter(p => p && p !== role);
  let [to, set] = useState(people.includes(recipient) && recipient || db.messages.findLast(m => m.to === role && m.id === id)?.from || people[0]),
    [body, type] = useState("");
  function send(e) {
    e.preventDefault();
    if (!body.trim()) return;
    change(d => {
      d.messages.push({
        id,
        to,
        from: role,
        body,
        date: time()
      });
      notify(d, to, "Message from " + role, id);
    });
    type("");
  }
  return jsxs(Sheet, {
    title: "Chat · " + id,
    children: [jsx(Steps, {
      options: people,
      current: to,
      choose: set
    }), db.messages.filter(m => m.id === id && (m.to === to && m.from === role || m.to === role && m.from === to)).map((m, i) => jsxs("p", {
      className: m.from === role ? "mine" : "bubble",
      children: [m.body, " ", jsx("small", {
        children: clock(m.date)
      })]
    }, i)), jsx("button", {
      className: "link",
      onClick: () => type("আমি লাইব্রেরির সামনে আছি।"),
      children: "\u0986\u09AE\u09BF \u09B2\u09BE\u0987\u09AC\u09CD\u09B0\u09C7\u09B0\u09BF\u09B0 \u09B8\u09BE\u09AE\u09A8\u09C7 \u0986\u099B\u09BF\u0964"
    }), jsxs("form", {
      className: "flex",
      onSubmit: send,
      children: [jsx("input", {
        value: body,
        onChange: e => type(e.target.value),
        placeholder: "Write a message",
        required: true
      }), jsx(Btn, {
        children: "Send"
      })]
    }), jsx("button", {
      onClick: () => modal({
        order: id
      }),
      children: "Back to order"
    })]
  });
}
