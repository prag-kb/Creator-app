// Sample data. This is only a picture of the app, so nothing here is clickable.
const menu = ["Home", "Bookings", "Analytics", "Brands and work", "Earnings"];

const requests = [
  {
    name: "Priya Sharma",
    call: "Video, 30 min",
    price: "₹1,500",
    time: "Fri 8 Jan, 4 PM",
    color: "bg-coral-soft",
  },
  {
    name: "Rohan Mehta",
    call: "Voice, 15 min",
    price: "₹800",
    time: "Sat 9 Jan, 11 AM",
    color: "bg-amber-100",
  },
];

export function ProductPreview() {
  return (
    <div
      role="img"
      aria-label="The bookings page with an AI assistant"
      className="h-[350px] overflow-hidden bg-coral pt-7 pr-6 text-sm text-cocoa lg:h-auto lg:min-h-[800px] lg:pt-18 lg:pr-18"
    >
      <div className="grid h-full rounded-tr-2xl bg-white shadow-[14px_14px_0_var(--color-coral-dark)] xl:grid-cols-[11rem_1fr]">
        <Menu />
        <div className="grid content-start gap-3 p-4 lg:p-7">
          <Assistant />
          <p className="text-xl font-bold lg:text-2xl">Bookings</p>
          <NextCall />
          <p className="lg:mt-2 lg:text-base lg:font-semibold">Needs your response</p>
          <Requests />
        </div>
      </div>
    </div>
  );
}

function Menu() {
  return (
    <div className="hidden bg-coral-light p-3 pt-6 xl:block">
      {menu.map((item) => (
        <p
          key={item}
          className={`rounded-lg px-3 py-2 ${item === "Bookings" ? "bg-white font-semibold" : "text-cocoa-muted"}`}
        >
          {item}
        </p>
      ))}
    </div>
  );
}

function NextCall() {
  return (
    <div className="hidden items-center gap-3 rounded-2xl bg-coral-soft p-4 lg:flex">
      <Avatar name="Kabir Singh" color="bg-white" />
      <div className="flex-1">
        <p className="font-semibold">Kabir Singh</p>
        <p className="text-cocoa-muted">Today, 4 PM. Video, 30 min</p>
      </div>
      <p className="font-semibold">Next call</p>
    </div>
  );
}

function Requests() {
  return requests.map((request, index) => (
    // A phone has less space, so it shows only the first request.
    <div
      key={request.name}
      className={`rounded-2xl border border-border-default p-3 lg:p-4 ${index > 0 ? "hidden lg:block" : ""}`}
    >
      <div className="flex items-center gap-3">
        <Avatar name={request.name} color={request.color} />
        <div className="flex-1">
          <p className="font-semibold">{request.name}</p>
          <p className="text-cocoa-muted">{request.call}</p>
        </div>
        <p className="font-semibold">{request.price}</p>
      </div>
      <div className="mt-3 hidden items-center gap-3 lg:flex">
        <p className="flex-1 text-cocoa-muted">{request.time}</p>
        <p className="rounded-lg border border-border-default px-3 py-2 font-semibold">Decline</p>
        <p className="rounded-lg bg-cocoa px-3 py-2 font-semibold text-white">Accept</p>
      </div>
    </div>
  ));
}

function Avatar({ name, color }: { name: string; color: string }) {
  return (
    <p className={`flex size-10 items-center justify-center rounded-full font-semibold ${color}`}>
      {name[0]}
    </p>
  );
}

function Assistant() {
  return (
    <div className="grid gap-2 rounded-2xl bg-cocoa p-3 text-white lg:mt-2 lg:p-4">
      <p className="flex items-center gap-2 font-semibold">
        <span className="text-lg leading-none text-coral">✦</span> AI assistant
      </p>

      {/* Phone message */}
      <p className="justify-self-end rounded-xl bg-coral px-3 py-2 font-semibold text-cocoa lg:hidden">
        Block Sunday for editing
      </p>
      <p className="justify-self-start rounded-xl bg-white/15 px-3 py-2 lg:hidden">
        Done. Sunday 10 Jan is blocked. <u>Undo</u>
      </p>

      {/* Computer message */}
      <p className="hidden justify-self-end rounded-xl bg-coral px-3 py-2 font-semibold text-cocoa lg:-mt-8 lg:block">
        Any meetings this week?
      </p>
      <p className="hidden justify-self-start rounded-xl bg-white/15 px-3 py-2 lg:block">
        Kabir today at 4 PM. Priya and Rohan are waiting for your reply.
      </p>
    </div>
  );
}
