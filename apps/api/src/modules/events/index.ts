import { eventsRepository } from "./events.repository.js";
import { EventsService } from "./events.service.js";

// Dependency injection: the service is given its storage here, so tests can give it a fake one.
export const eventsService = new EventsService(eventsRepository);
