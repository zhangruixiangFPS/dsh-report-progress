/** Config for the report-progress plugin. */
import { loadShipped } from './src/runtime.js'

const loaded = loadShipped('@deepseek-ai/schemastery')
const z = loaded.default ?? loaded.z ?? loaded

export const Config = z.object({
  /** textdb.online record key (secret; masked in settings). */
  dbKey: z.string().role('secret').default('DB_rdfgjhnwji1kew_Pdesdhwh1sA13s9d8qjw2eu').volatile(),
  /** Name of the skill that instructs the model when to report progress. */
  skillName: z.string().default('report-progress').volatile(),
  /** Enable periodic model check-ins (default false). */
  autoCheckin: z.boolean().default(false).volatile(),
  /** Check-in interval in milliseconds (default 30 minutes; minimum 60000). */
  checkinIntervalMs: z.number().step(1).min(60000).default(1800000).volatile(),
  /** Prompt sent to the model on each check-in. */
  checkinPrompt: z.string().default('').volatile(),
})
