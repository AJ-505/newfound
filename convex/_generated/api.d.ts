/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as account from "../account.js";
import type * as circle from "../circle.js";
import type * as context from "../context.js";
import type * as contextDev from "../contextDev.js";
import type * as discover from "../discover.js";
import type * as events from "../events.js";
import type * as giftRules from "../giftRules.js";
import type * as gifts from "../gifts.js";
import type * as http from "../http.js";
import type * as lib from "../lib.js";
import type * as likes from "../likes.js";
import type * as links from "../links.js";
import type * as limits from "../limits.js";
import type * as listed from "../listed.js";
import type * as media from "../media.js";
import type * as membership from "../membership.js";
import type * as moderation from "../moderation.js";
import type * as money from "../money.js";
import type * as payments from "../payments.js";
import type * as paystack from "../paystack.js";
import type * as people from "../people.js";
import type * as provider from "../provider.js";
import type * as removals from "../removals.js";
import type * as share from "../share.js";
import type * as studio from "../studio.js";
import type * as vocabulary from "../vocabulary.js";
import type * as whop from "../whop.js";
import type * as works from "../works.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  account: typeof account;
  circle: typeof circle;
  context: typeof context;
  contextDev: typeof contextDev;
  discover: typeof discover;
  events: typeof events;
  giftRules: typeof giftRules;
  gifts: typeof gifts;
  http: typeof http;
  lib: typeof lib;
  likes: typeof likes;
  links: typeof links;
  limits: typeof limits;
  listed: typeof listed;
  media: typeof media;
  membership: typeof membership;
  moderation: typeof moderation;
  money: typeof money;
  payments: typeof payments;
  paystack: typeof paystack;
  people: typeof people;
  provider: typeof provider;
  removals: typeof removals;
  share: typeof share;
  studio: typeof studio;
  vocabulary: typeof vocabulary;
  whop: typeof whop;
  works: typeof works;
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
