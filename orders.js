"use strict";
// Order processing, payment and inventory updates.

// orders
const finished = (o) => ["Delivered", "Collected"].includes(o.status);
const live = (o) =>
  !finished(o) && !["Rejected", "Cancelled"].includes(o.status);
const flow = (o) => [
  "Placed",
  "Accepted",
  "Preparing",
  "Ready",
  ...(o.pickup
    ? ["Collected"]
    : ["Assigned", "Picked Up", "On the Way", "Delivered"]),
];
function notify(db, to, body, id) {
  db.alerts.unshift({ to, body, id, date: time() });
}
function pay(db, amount, title, user = student) {
  if (user === student) {
    if (db.balance + amount < 0)
      throw Error("Insufficient balance. Top up your wallet or select cash.");
    db.balance += amount;
  }
  db.ledger.unshift({ amount, title, user, date: time() });
}
function place(db, details) {
  if (!db.cart.length) throw Error("Cart is empty");
  let items = db.cart.map((c) => {
    let item = db.items.find((x) => x.id === c.id);
    if (!item || item.stock < c.qty || !db.shops[item.shop].active)
      throw Error("Availability changed. Review your cart.");
    if (item.deadline && Date.parse(item.deadline + "+06:00") <= time())
      throw Error("Preorder closed");
    if (c.price !== item.price)
      throw Error("Price changed. Remove and re-add this item.");
    if (!Number.isInteger(c.qty) || c.qty < 1) throw Error("Invalid quantity");
    return { ...item, qty: c.qty, image: undefined };
  });
  let subtotal = items.reduce((a, i) => a + i.qty * i.price, 0);
  const shop = db.shops[items[0].shop];
  if (items.some((item) => item.shop !== shop.id))
    throw Error("Please order from one shop at a time");
  const fee = feeFor(shop, details.pickup);
  let discount = details.promo && subtotal >= 100 ? 10 : 0;
  let total = subtotal + fee - discount;
  let id = "UE-" + String(++db.serial).padStart(3, "0");
  if (details.method === "Wallet") pay(db, -total, id);
  for (const line of items)
    db.items.find((i) => i.id === line.id).stock -= line.qty;
  let order = {
    ...details,
    items,
    id,
    shop: items[0].shop,
    origin: shop.location,
    km: shop.km || 0,
    pin: shop.pin?.slice(),
    total,
    fee,
    subtotal,
    discount,
    date: time(),
    status: "Placed",
    history: [["Placed", time()]],
  };
  db.orders.unshift(order);
  db.cart = [];
  notify(db, owner, "New order", id);
  return id;
}
function transition(db, id, next, actor, reason) {
  const o = db.orders.find((i) => i.id === id);
  if (!o || !live(o)) throw Error("Order already closed");
  if (next === "Cancelled" || next === "Rejected") {
    if (
      o.status !== "Placed" ||
      actor !== (next === "Cancelled" ? student : owner)
    )
      throw Error("This order has already been accepted.");
    o.reason = reason;
    if (o.method === "Wallet") pay(db, o.total, "Refund " + id);
    for (const line of o.items) {
      let i = db.items.find((x) => x.id === line.id);
      if (i) i.stock += line.qty;
    }
  } else {
    if (flow(o)[flow(o).indexOf(o.status) + 1] !== next)
      throw Error("Order updated. Check the current status.");
    if (["Assigned", "Picked Up", "On the Way", "Delivered"].includes(next)) {
      if (
        !actor.startsWith(runner) ||
        db.online[actor] === false ||
        (o.assigned && o.assigned !== actor)
      )
        throw Error("Runner unavailable");
      o.assigned = actor;
      if (next === "Delivered") pay(db, rewardFor(o), id, actor);
    } else if (actor !== owner) throw Error("Switch to Shop Owner");
  }
  o.status = next;
  o.history.push([next, time()]);
  notify(db, student, next, id);
}
function bootstrap(seed) {
  let d = seed();
  for (let n = 0; n < 12; n++) {
    let item = d.items.find((x) => x.shop === n % 5);
    let date = time() - n * 3600000 - 1800000;
    d.orders.push({
      id: "UE-" + (41 - n).toString().padStart(3, "0"),
      name: "Demo customer " + (n + 1),
      items: [{ ...item, qty: 1 }],
      date,
      shop: item.shop,
      subtotal: item.price,
      total: item.price + feeFor(d.shops[item.shop], n % 2),
      fee: feeFor(d.shops[item.shop], n % 2),
      discount: 0,
      status: n % 2 ? "Collected" : "Delivered",
      pickup: !!(n % 2),
      assigned: n % 2 ? null : "Runner 2",
      destination: "Main Entrance",
      method: "Cash",
      slot: "ASAP",
      history: [
        ["Placed", date],
        [n % 2 ? "Collected" : "Delivered", date + 900000],
      ],
      sample: true,
    });
  }
  return d;
}
