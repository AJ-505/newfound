/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as discover from "../discover.js";
import type * as events from "../events.js";
import type * as lib from "../lib.js";
import type * as likes from "../likes.js";
import type * as limits from "../limits.js";
import type * as media from "../media.js";
import type * as moderation from "../moderation.js";
import type * as people from "../people.js";
import type * as studio from "../studio.js";
import type * as vocabulary from "../vocabulary.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  discover: typeof discover;
  events: typeof events;
  lib: typeof lib;
  likes: typeof likes;
  limits: typeof limits;
  media: typeof media;
  moderation: typeof moderation;
  people: typeof people;
  studio: typeof studio;
  vocabulary: typeof vocabulary;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
