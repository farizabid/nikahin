import * as appSchema from "./schema";
import { authSchema } from "./auth-schema";

export const schema = {
  ...appSchema,
  ...authSchema,
};

export * from "./schema";
export * from "./auth-schema";
export * from "./client";
export {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  ne,
  or,
  sql,
} from "drizzle-orm";
