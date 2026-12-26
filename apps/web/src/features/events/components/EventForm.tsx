import { useState, type FormEvent } from "react";
import moment from "moment";
import { EVENT_TITLE_MAX, type CalendarEvent, type EventInput, type EventsOverview } from "@creatorapp/shared";
import { addEvent, updateEvent } from "@/api/eventsApi";
import { ErrorText } from "@/components/shared/ErrorText";
import { Button, Modal } from "@/components/ui";
import { errorMessage } from "@/lib/errorMessage";
import { primaryButtonClass } from "@/styles/classes";

const labelClass = "grid gap-1.5 text-[13px] font-semibold";
const inputClass = "h-11 w-full min-w-0 rounded-[10px] border border-border-default bg-white px-3 text-base font-normal";

type EventFormProps = {
  event: CalendarEvent | null; // null adds a new event
  onSaved: (overview: EventsOverview) => void;
  onClose: () => void;
};

export function EventForm({ event, onSaved, onClose }: EventFormProps) {
  const [title, setTitle] = useState(event?.title ?? "");
  const [type, setType] = useState<EventInput["type"]>(event?.type ?? "shoot");
  const [priority, setPriority] = useState<EventInput["priority"]>(event?.priority ?? "normal");
  const [date, setDate] = useState(() => (event ? moment(event.startsAt) : moment().add(1, "day")).format("YYYY-MM-DD"));
  const [start, setStart] = useState(event ? moment(event.startsAt).format("HH:mm") : "10:00");
  const [end, setEnd] = useState(event ? moment(event.endsAt).format("HH:mm") : "11:00");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(submitEvent: FormEvent) {
    submitEvent.preventDefault();
    const startsAt = moment(`${date}T${start}`);
    const endsAt = moment(`${date}T${end}`);
    if (endsAt <= startsAt) return setError("The end has to be after the start.");
    if (endsAt <= moment()) return setError("This time has already passed.");

    const input = { title, type, priority, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString() };
    setError("");
    setIsLoading(true);
    try {
      onSaved(event ? await updateEvent(event.id, input) : await addEvent(input));
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setIsLoading(false);
    }
  }

  return (
    <Modal.Backdrop
      isOpen
      onOpenChange={onClose}
      isDismissable={false}
      isKeyboardDismissDisabled={isLoading}
      className="bg-action-dark/45"
    >
      <Modal.Container placement="center" scroll="outside">
        <Modal.Dialog className="w-full rounded-[18px] bg-white p-5 sm:w-[480px] sm:max-w-none sm:p-7">
          <form onSubmit={handleSubmit} className="grid gap-4">
            <Modal.Heading className="text-[19px] font-semibold">{event ? "Change event" : "Add event"}</Modal.Heading>

            <label className={labelClass}>
              Title
              <input
                required
                autoFocus
                pattern=".*\S.*"
                maxLength={EVENT_TITLE_MAX}
                placeholder="Studio shoot"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className={inputClass}
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className={labelClass}>
                Type
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as EventInput["type"])}
                  className={inputClass}
                >
                  <option value="shoot">Shoot</option>
                  <option value="appointment">Appointment</option>
                  <option value="blocked">Blocked time</option>
                </select>
              </label>
              <label className={labelClass}>
                Priority
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as EventInput["priority"])}
                  className={inputClass}
                >
                  <option value="high">High</option>
                  <option value="normal">Normal</option>
                  <option value="low">Low</option>
                </select>
              </label>
            </div>

            <label className={labelClass}>
              Date
              <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />
            </label>
            <div className="grid grid-cols-2 gap-4">
              <label className={labelClass}>
                Start
                <input
                  type="time"
                  required
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className={labelClass}>
                End
                <input type="time" required value={end} onChange={(e) => setEnd(e.target.value)} className={inputClass} />
              </label>
            </div>

            <p className="text-xs leading-[17px] text-text-secondary">
              If this clashes with something, the higher priority keeps its time.
            </p>
            {error && <ErrorText announce>{error}</ErrorText>}

            <div className="grid grid-cols-2 gap-3">
              <Button variant="outline" isDisabled={isLoading} onPress={onClose} className="h-12 w-full rounded-[10px] md:h-12">
                Cancel
              </Button>
              <Button type="submit" isPending={isLoading} className={`w-full ${primaryButtonClass}`}>
                Save event
              </Button>
            </div>
          </form>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
