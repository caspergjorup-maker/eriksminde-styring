import { z } from "zod";

/**
 * Id of a row whose table holds hand-made ids. The first fields were created
 * with ids such as f1000000-0000-0000-0000-000000000008, which the database
 * accepts but zod's strict `uuid()` rejects, so those rows could not be saved.
 */
export const looseId = () => z.guid();
