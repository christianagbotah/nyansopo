
/**
 * Client
**/

import * as runtime from './runtime/library.js';
import $Types = runtime.Types // general types
import $Public = runtime.Types.Public
import $Utils = runtime.Types.Utils
import $Extensions = runtime.Types.Extensions
import $Result = runtime.Types.Result

export type PrismaPromise<T> = $Public.PrismaPromise<T>


/**
 * Model Plan
 * 
 */
export type Plan = $Result.DefaultSelection<Prisma.$PlanPayload>
/**
 * Model Tenant
 * 
 */
export type Tenant = $Result.DefaultSelection<Prisma.$TenantPayload>
/**
 * Model TenantInvoice
 * ── Platform money ledger (wave 115) ────────────────────────────────────
 *  * The control plane is the platform's financial source of truth: what each
 *  * tenant was billed, what was collected, through which channel. Mirrors the
 *  * wave-90 school-side invoice shape (NSB-…, per-student-per-term pricing)
 *  * but lives here so the platform can see its own revenue across every
 *  * tenant database. Settling an invoice is the same event as activating the
 *  * tenant — the money IS the switch.
 */
export type TenantInvoice = $Result.DefaultSelection<Prisma.$TenantInvoicePayload>
/**
 * Model TenantPayment
 * 
 */
export type TenantPayment = $Result.DefaultSelection<Prisma.$TenantPaymentPayload>
/**
 * Model UserIndex
 * 
 */
export type UserIndex = $Result.DefaultSelection<Prisma.$UserIndexPayload>
/**
 * Model OperatorAlias
 * ── Platform operator usernames ──────────────────────────────────────────
 *  * The Lightworld platform console (nyansapoadmin.lightworldtech.com) signs
 *  * in with a BARE username as well as an email — the operator types
 *  * "lightworld" instead of the full address. A username is an alias for a
 *  * platform-staff account in the main database: /api/auth resolves it here
 *  * BEFORE the user lookup, then authenticates against the aliased email.
 *  * School-side users stay email-only — usernames are a platform-console
 *  * affordance, not a school feature.
 */
export type OperatorAlias = $Result.DefaultSelection<Prisma.$OperatorAliasPayload>

/**
 * ##  Prisma Client ʲˢ
 *
 * Type-safe database client for TypeScript & Node.js
 * @example
 * ```
 * const prisma = new PrismaClient()
 * // Fetch zero or more Plans
 * const plans = await prisma.plan.findMany()
 * ```
 *
 *
 * Read more in our [docs](https://www.prisma.io/docs/reference/tools-and-interfaces/prisma-client).
 */
export class PrismaClient<
  ClientOptions extends Prisma.PrismaClientOptions = Prisma.PrismaClientOptions,
  const U = 'log' extends keyof ClientOptions ? ClientOptions['log'] extends Array<Prisma.LogLevel | Prisma.LogDefinition> ? Prisma.GetEvents<ClientOptions['log']> : never : never,
  ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs
> {
  [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['other'] }

    /**
   * ##  Prisma Client ʲˢ
   *
   * Type-safe database client for TypeScript & Node.js
   * @example
   * ```
   * const prisma = new PrismaClient()
   * // Fetch zero or more Plans
   * const plans = await prisma.plan.findMany()
   * ```
   *
   *
   * Read more in our [docs](https://www.prisma.io/docs/reference/tools-and-interfaces/prisma-client).
   */

  constructor(optionsArg ?: Prisma.Subset<ClientOptions, Prisma.PrismaClientOptions>);
  $on<V extends U>(eventType: V, callback: (event: V extends 'query' ? Prisma.QueryEvent : Prisma.LogEvent) => void): PrismaClient;

  /**
   * Connect with the database
   */
  $connect(): $Utils.JsPromise<void>;

  /**
   * Disconnect from the database
   */
  $disconnect(): $Utils.JsPromise<void>;

/**
   * Executes a prepared raw query and returns the number of affected rows.
   * @example
   * ```
   * const result = await prisma.$executeRaw`UPDATE User SET cool = ${true} WHERE email = ${'user@email.com'};`
   * ```
   *
   * Read more in our [docs](https://www.prisma.io/docs/reference/tools-and-interfaces/prisma-client/raw-database-access).
   */
  $executeRaw<T = unknown>(query: TemplateStringsArray | Prisma.Sql, ...values: any[]): Prisma.PrismaPromise<number>;

  /**
   * Executes a raw query and returns the number of affected rows.
   * Susceptible to SQL injections, see documentation.
   * @example
   * ```
   * const result = await prisma.$executeRawUnsafe('UPDATE User SET cool = $1 WHERE email = $2 ;', true, 'user@email.com')
   * ```
   *
   * Read more in our [docs](https://www.prisma.io/docs/reference/tools-and-interfaces/prisma-client/raw-database-access).
   */
  $executeRawUnsafe<T = unknown>(query: string, ...values: any[]): Prisma.PrismaPromise<number>;

  /**
   * Performs a prepared raw query and returns the `SELECT` data.
   * @example
   * ```
   * const result = await prisma.$queryRaw`SELECT * FROM User WHERE id = ${1} OR email = ${'user@email.com'};`
   * ```
   *
   * Read more in our [docs](https://www.prisma.io/docs/reference/tools-and-interfaces/prisma-client/raw-database-access).
   */
  $queryRaw<T = unknown>(query: TemplateStringsArray | Prisma.Sql, ...values: any[]): Prisma.PrismaPromise<T>;

  /**
   * Performs a raw query and returns the `SELECT` data.
   * Susceptible to SQL injections, see documentation.
   * @example
   * ```
   * const result = await prisma.$queryRawUnsafe('SELECT * FROM User WHERE id = $1 OR email = $2;', 1, 'user@email.com')
   * ```
   *
   * Read more in our [docs](https://www.prisma.io/docs/reference/tools-and-interfaces/prisma-client/raw-database-access).
   */
  $queryRawUnsafe<T = unknown>(query: string, ...values: any[]): Prisma.PrismaPromise<T>;


  /**
   * Allows the running of a sequence of read/write operations that are guaranteed to either succeed or fail as a whole.
   * @example
   * ```
   * const [george, bob, alice] = await prisma.$transaction([
   *   prisma.user.create({ data: { name: 'George' } }),
   *   prisma.user.create({ data: { name: 'Bob' } }),
   *   prisma.user.create({ data: { name: 'Alice' } }),
   * ])
   * ```
   * 
   * Read more in our [docs](https://www.prisma.io/docs/concepts/components/prisma-client/transactions).
   */
  $transaction<P extends Prisma.PrismaPromise<any>[]>(arg: [...P], options?: { isolationLevel?: Prisma.TransactionIsolationLevel }): $Utils.JsPromise<runtime.Types.Utils.UnwrapTuple<P>>

  $transaction<R>(fn: (prisma: Omit<PrismaClient, runtime.ITXClientDenyList>) => $Utils.JsPromise<R>, options?: { maxWait?: number, timeout?: number, isolationLevel?: Prisma.TransactionIsolationLevel }): $Utils.JsPromise<R>


  $extends: $Extensions.ExtendsHook<"extends", Prisma.TypeMapCb<ClientOptions>, ExtArgs, $Utils.Call<Prisma.TypeMapCb<ClientOptions>, {
    extArgs: ExtArgs
  }>>

      /**
   * `prisma.plan`: Exposes CRUD operations for the **Plan** model.
    * Example usage:
    * ```ts
    * // Fetch zero or more Plans
    * const plans = await prisma.plan.findMany()
    * ```
    */
  get plan(): Prisma.PlanDelegate<ExtArgs, ClientOptions>;

  /**
   * `prisma.tenant`: Exposes CRUD operations for the **Tenant** model.
    * Example usage:
    * ```ts
    * // Fetch zero or more Tenants
    * const tenants = await prisma.tenant.findMany()
    * ```
    */
  get tenant(): Prisma.TenantDelegate<ExtArgs, ClientOptions>;

  /**
   * `prisma.tenantInvoice`: Exposes CRUD operations for the **TenantInvoice** model.
    * Example usage:
    * ```ts
    * // Fetch zero or more TenantInvoices
    * const tenantInvoices = await prisma.tenantInvoice.findMany()
    * ```
    */
  get tenantInvoice(): Prisma.TenantInvoiceDelegate<ExtArgs, ClientOptions>;

  /**
   * `prisma.tenantPayment`: Exposes CRUD operations for the **TenantPayment** model.
    * Example usage:
    * ```ts
    * // Fetch zero or more TenantPayments
    * const tenantPayments = await prisma.tenantPayment.findMany()
    * ```
    */
  get tenantPayment(): Prisma.TenantPaymentDelegate<ExtArgs, ClientOptions>;

  /**
   * `prisma.userIndex`: Exposes CRUD operations for the **UserIndex** model.
    * Example usage:
    * ```ts
    * // Fetch zero or more UserIndices
    * const userIndices = await prisma.userIndex.findMany()
    * ```
    */
  get userIndex(): Prisma.UserIndexDelegate<ExtArgs, ClientOptions>;

  /**
   * `prisma.operatorAlias`: Exposes CRUD operations for the **OperatorAlias** model.
    * Example usage:
    * ```ts
    * // Fetch zero or more OperatorAliases
    * const operatorAliases = await prisma.operatorAlias.findMany()
    * ```
    */
  get operatorAlias(): Prisma.OperatorAliasDelegate<ExtArgs, ClientOptions>;
}

export namespace Prisma {
  export import DMMF = runtime.DMMF

  export type PrismaPromise<T> = $Public.PrismaPromise<T>

  /**
   * Validator
   */
  export import validator = runtime.Public.validator

  /**
   * Prisma Errors
   */
  export import PrismaClientKnownRequestError = runtime.PrismaClientKnownRequestError
  export import PrismaClientUnknownRequestError = runtime.PrismaClientUnknownRequestError
  export import PrismaClientRustPanicError = runtime.PrismaClientRustPanicError
  export import PrismaClientInitializationError = runtime.PrismaClientInitializationError
  export import PrismaClientValidationError = runtime.PrismaClientValidationError

  /**
   * Re-export of sql-template-tag
   */
  export import sql = runtime.sqltag
  export import empty = runtime.empty
  export import join = runtime.join
  export import raw = runtime.raw
  export import Sql = runtime.Sql



  /**
   * Decimal.js
   */
  export import Decimal = runtime.Decimal

  export type DecimalJsLike = runtime.DecimalJsLike

  /**
   * Metrics
   */
  export type Metrics = runtime.Metrics
  export type Metric<T> = runtime.Metric<T>
  export type MetricHistogram = runtime.MetricHistogram
  export type MetricHistogramBucket = runtime.MetricHistogramBucket

  /**
  * Extensions
  */
  export import Extension = $Extensions.UserArgs
  export import getExtensionContext = runtime.Extensions.getExtensionContext
  export import Args = $Public.Args
  export import Payload = $Public.Payload
  export import Result = $Public.Result
  export import Exact = $Public.Exact

  /**
   * Prisma Client JS version: 6.19.2
   * Query Engine version: c2990dca591cba766e3b7ef5d9e8a84796e47ab7
   */
  export type PrismaVersion = {
    client: string
  }

  export const prismaVersion: PrismaVersion

  /**
   * Utility Types
   */


  export import Bytes = runtime.Bytes
  export import JsonObject = runtime.JsonObject
  export import JsonArray = runtime.JsonArray
  export import JsonValue = runtime.JsonValue
  export import InputJsonObject = runtime.InputJsonObject
  export import InputJsonArray = runtime.InputJsonArray
  export import InputJsonValue = runtime.InputJsonValue

  /**
   * Types of the values used to represent different kinds of `null` values when working with JSON fields.
   *
   * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
   */
  namespace NullTypes {
    /**
    * Type of `Prisma.DbNull`.
    *
    * You cannot use other instances of this class. Please use the `Prisma.DbNull` value.
    *
    * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
    */
    class DbNull {
      private DbNull: never
      private constructor()
    }

    /**
    * Type of `Prisma.JsonNull`.
    *
    * You cannot use other instances of this class. Please use the `Prisma.JsonNull` value.
    *
    * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
    */
    class JsonNull {
      private JsonNull: never
      private constructor()
    }

    /**
    * Type of `Prisma.AnyNull`.
    *
    * You cannot use other instances of this class. Please use the `Prisma.AnyNull` value.
    *
    * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
    */
    class AnyNull {
      private AnyNull: never
      private constructor()
    }
  }

  /**
   * Helper for filtering JSON entries that have `null` on the database (empty on the db)
   *
   * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
   */
  export const DbNull: NullTypes.DbNull

  /**
   * Helper for filtering JSON entries that have JSON `null` values (not empty on the db)
   *
   * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
   */
  export const JsonNull: NullTypes.JsonNull

  /**
   * Helper for filtering JSON entries that are `Prisma.DbNull` or `Prisma.JsonNull`
   *
   * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
   */
  export const AnyNull: NullTypes.AnyNull

  type SelectAndInclude = {
    select: any
    include: any
  }

  type SelectAndOmit = {
    select: any
    omit: any
  }

  /**
   * Get the type of the value, that the Promise holds.
   */
  export type PromiseType<T extends PromiseLike<any>> = T extends PromiseLike<infer U> ? U : T;

  /**
   * Get the return type of a function which returns a Promise.
   */
  export type PromiseReturnType<T extends (...args: any) => $Utils.JsPromise<any>> = PromiseType<ReturnType<T>>

  /**
   * From T, pick a set of properties whose keys are in the union K
   */
  type Prisma__Pick<T, K extends keyof T> = {
      [P in K]: T[P];
  };


  export type Enumerable<T> = T | Array<T>;

  export type RequiredKeys<T> = {
    [K in keyof T]-?: {} extends Prisma__Pick<T, K> ? never : K
  }[keyof T]

  export type TruthyKeys<T> = keyof {
    [K in keyof T as T[K] extends false | undefined | null ? never : K]: K
  }

  export type TrueKeys<T> = TruthyKeys<Prisma__Pick<T, RequiredKeys<T>>>

  /**
   * Subset
   * @desc From `T` pick properties that exist in `U`. Simple version of Intersection
   */
  export type Subset<T, U> = {
    [key in keyof T]: key extends keyof U ? T[key] : never;
  };

  /**
   * SelectSubset
   * @desc From `T` pick properties that exist in `U`. Simple version of Intersection.
   * Additionally, it validates, if both select and include are present. If the case, it errors.
   */
  export type SelectSubset<T, U> = {
    [key in keyof T]: key extends keyof U ? T[key] : never
  } &
    (T extends SelectAndInclude
      ? 'Please either choose `select` or `include`.'
      : T extends SelectAndOmit
        ? 'Please either choose `select` or `omit`.'
        : {})

  /**
   * Subset + Intersection
   * @desc From `T` pick properties that exist in `U` and intersect `K`
   */
  export type SubsetIntersection<T, U, K> = {
    [key in keyof T]: key extends keyof U ? T[key] : never
  } &
    K

  type Without<T, U> = { [P in Exclude<keyof T, keyof U>]?: never };

  /**
   * XOR is needed to have a real mutually exclusive union type
   * https://stackoverflow.com/questions/42123407/does-typescript-support-mutually-exclusive-types
   */
  type XOR<T, U> =
    T extends object ?
    U extends object ?
      (Without<T, U> & U) | (Without<U, T> & T)
    : U : T


  /**
   * Is T a Record?
   */
  type IsObject<T extends any> = T extends Array<any>
  ? False
  : T extends Date
  ? False
  : T extends Uint8Array
  ? False
  : T extends BigInt
  ? False
  : T extends object
  ? True
  : False


  /**
   * If it's T[], return T
   */
  export type UnEnumerate<T extends unknown> = T extends Array<infer U> ? U : T

  /**
   * From ts-toolbelt
   */

  type __Either<O extends object, K extends Key> = Omit<O, K> &
    {
      // Merge all but K
      [P in K]: Prisma__Pick<O, P & keyof O> // With K possibilities
    }[K]

  type EitherStrict<O extends object, K extends Key> = Strict<__Either<O, K>>

  type EitherLoose<O extends object, K extends Key> = ComputeRaw<__Either<O, K>>

  type _Either<
    O extends object,
    K extends Key,
    strict extends Boolean
  > = {
    1: EitherStrict<O, K>
    0: EitherLoose<O, K>
  }[strict]

  type Either<
    O extends object,
    K extends Key,
    strict extends Boolean = 1
  > = O extends unknown ? _Either<O, K, strict> : never

  export type Union = any

  type PatchUndefined<O extends object, O1 extends object> = {
    [K in keyof O]: O[K] extends undefined ? At<O1, K> : O[K]
  } & {}

  /** Helper Types for "Merge" **/
  export type IntersectOf<U extends Union> = (
    U extends unknown ? (k: U) => void : never
  ) extends (k: infer I) => void
    ? I
    : never

  export type Overwrite<O extends object, O1 extends object> = {
      [K in keyof O]: K extends keyof O1 ? O1[K] : O[K];
  } & {};

  type _Merge<U extends object> = IntersectOf<Overwrite<U, {
      [K in keyof U]-?: At<U, K>;
  }>>;

  type Key = string | number | symbol;
  type AtBasic<O extends object, K extends Key> = K extends keyof O ? O[K] : never;
  type AtStrict<O extends object, K extends Key> = O[K & keyof O];
  type AtLoose<O extends object, K extends Key> = O extends unknown ? AtStrict<O, K> : never;
  export type At<O extends object, K extends Key, strict extends Boolean = 1> = {
      1: AtStrict<O, K>;
      0: AtLoose<O, K>;
  }[strict];

  export type ComputeRaw<A extends any> = A extends Function ? A : {
    [K in keyof A]: A[K];
  } & {};

  export type OptionalFlat<O> = {
    [K in keyof O]?: O[K];
  } & {};

  type _Record<K extends keyof any, T> = {
    [P in K]: T;
  };

  // cause typescript not to expand types and preserve names
  type NoExpand<T> = T extends unknown ? T : never;

  // this type assumes the passed object is entirely optional
  type AtLeast<O extends object, K extends string> = NoExpand<
    O extends unknown
    ? | (K extends keyof O ? { [P in K]: O[P] } & O : O)
      | {[P in keyof O as P extends K ? P : never]-?: O[P]} & O
    : never>;

  type _Strict<U, _U = U> = U extends unknown ? U & OptionalFlat<_Record<Exclude<Keys<_U>, keyof U>, never>> : never;

  export type Strict<U extends object> = ComputeRaw<_Strict<U>>;
  /** End Helper Types for "Merge" **/

  export type Merge<U extends object> = ComputeRaw<_Merge<Strict<U>>>;

  /**
  A [[Boolean]]
  */
  export type Boolean = True | False

  // /**
  // 1
  // */
  export type True = 1

  /**
  0
  */
  export type False = 0

  export type Not<B extends Boolean> = {
    0: 1
    1: 0
  }[B]

  export type Extends<A1 extends any, A2 extends any> = [A1] extends [never]
    ? 0 // anything `never` is false
    : A1 extends A2
    ? 1
    : 0

  export type Has<U extends Union, U1 extends Union> = Not<
    Extends<Exclude<U1, U>, U1>
  >

  export type Or<B1 extends Boolean, B2 extends Boolean> = {
    0: {
      0: 0
      1: 1
    }
    1: {
      0: 1
      1: 1
    }
  }[B1][B2]

  export type Keys<U extends Union> = U extends unknown ? keyof U : never

  type Cast<A, B> = A extends B ? A : B;

  export const type: unique symbol;



  /**
   * Used by group by
   */

  export type GetScalarType<T, O> = O extends object ? {
    [P in keyof T]: P extends keyof O
      ? O[P]
      : never
  } : never

  type FieldPaths<
    T,
    U = Omit<T, '_avg' | '_sum' | '_count' | '_min' | '_max'>
  > = IsObject<T> extends True ? U : T

  type GetHavingFields<T> = {
    [K in keyof T]: Or<
      Or<Extends<'OR', K>, Extends<'AND', K>>,
      Extends<'NOT', K>
    > extends True
      ? // infer is only needed to not hit TS limit
        // based on the brilliant idea of Pierre-Antoine Mills
        // https://github.com/microsoft/TypeScript/issues/30188#issuecomment-478938437
        T[K] extends infer TK
        ? GetHavingFields<UnEnumerate<TK> extends object ? Merge<UnEnumerate<TK>> : never>
        : never
      : {} extends FieldPaths<T[K]>
      ? never
      : K
  }[keyof T]

  /**
   * Convert tuple to union
   */
  type _TupleToUnion<T> = T extends (infer E)[] ? E : never
  type TupleToUnion<K extends readonly any[]> = _TupleToUnion<K>
  type MaybeTupleToUnion<T> = T extends any[] ? TupleToUnion<T> : T

  /**
   * Like `Pick`, but additionally can also accept an array of keys
   */
  type PickEnumerable<T, K extends Enumerable<keyof T> | keyof T> = Prisma__Pick<T, MaybeTupleToUnion<K>>

  /**
   * Exclude all keys with underscores
   */
  type ExcludeUnderscoreKeys<T extends string> = T extends `_${string}` ? never : T


  export type FieldRef<Model, FieldType> = runtime.FieldRef<Model, FieldType>

  type FieldRefInputType<Model, FieldType> = Model extends never ? never : FieldRef<Model, FieldType>


  export const ModelName: {
    Plan: 'Plan',
    Tenant: 'Tenant',
    TenantInvoice: 'TenantInvoice',
    TenantPayment: 'TenantPayment',
    UserIndex: 'UserIndex',
    OperatorAlias: 'OperatorAlias'
  };

  export type ModelName = (typeof ModelName)[keyof typeof ModelName]


  export type Datasources = {
    db?: Datasource
  }

  interface TypeMapCb<ClientOptions = {}> extends $Utils.Fn<{extArgs: $Extensions.InternalArgs }, $Utils.Record<string, any>> {
    returns: Prisma.TypeMap<this['params']['extArgs'], ClientOptions extends { omit: infer OmitOptions } ? OmitOptions : {}>
  }

  export type TypeMap<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> = {
    globalOmitOptions: {
      omit: GlobalOmitOptions
    }
    meta: {
      modelProps: "plan" | "tenant" | "tenantInvoice" | "tenantPayment" | "userIndex" | "operatorAlias"
      txIsolationLevel: Prisma.TransactionIsolationLevel
    }
    model: {
      Plan: {
        payload: Prisma.$PlanPayload<ExtArgs>
        fields: Prisma.PlanFieldRefs
        operations: {
          findUnique: {
            args: Prisma.PlanFindUniqueArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$PlanPayload> | null
          }
          findUniqueOrThrow: {
            args: Prisma.PlanFindUniqueOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$PlanPayload>
          }
          findFirst: {
            args: Prisma.PlanFindFirstArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$PlanPayload> | null
          }
          findFirstOrThrow: {
            args: Prisma.PlanFindFirstOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$PlanPayload>
          }
          findMany: {
            args: Prisma.PlanFindManyArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$PlanPayload>[]
          }
          create: {
            args: Prisma.PlanCreateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$PlanPayload>
          }
          createMany: {
            args: Prisma.PlanCreateManyArgs<ExtArgs>
            result: BatchPayload
          }
          createManyAndReturn: {
            args: Prisma.PlanCreateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$PlanPayload>[]
          }
          delete: {
            args: Prisma.PlanDeleteArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$PlanPayload>
          }
          update: {
            args: Prisma.PlanUpdateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$PlanPayload>
          }
          deleteMany: {
            args: Prisma.PlanDeleteManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateMany: {
            args: Prisma.PlanUpdateManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateManyAndReturn: {
            args: Prisma.PlanUpdateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$PlanPayload>[]
          }
          upsert: {
            args: Prisma.PlanUpsertArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$PlanPayload>
          }
          aggregate: {
            args: Prisma.PlanAggregateArgs<ExtArgs>
            result: $Utils.Optional<AggregatePlan>
          }
          groupBy: {
            args: Prisma.PlanGroupByArgs<ExtArgs>
            result: $Utils.Optional<PlanGroupByOutputType>[]
          }
          count: {
            args: Prisma.PlanCountArgs<ExtArgs>
            result: $Utils.Optional<PlanCountAggregateOutputType> | number
          }
        }
      }
      Tenant: {
        payload: Prisma.$TenantPayload<ExtArgs>
        fields: Prisma.TenantFieldRefs
        operations: {
          findUnique: {
            args: Prisma.TenantFindUniqueArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TenantPayload> | null
          }
          findUniqueOrThrow: {
            args: Prisma.TenantFindUniqueOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TenantPayload>
          }
          findFirst: {
            args: Prisma.TenantFindFirstArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TenantPayload> | null
          }
          findFirstOrThrow: {
            args: Prisma.TenantFindFirstOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TenantPayload>
          }
          findMany: {
            args: Prisma.TenantFindManyArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TenantPayload>[]
          }
          create: {
            args: Prisma.TenantCreateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TenantPayload>
          }
          createMany: {
            args: Prisma.TenantCreateManyArgs<ExtArgs>
            result: BatchPayload
          }
          createManyAndReturn: {
            args: Prisma.TenantCreateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TenantPayload>[]
          }
          delete: {
            args: Prisma.TenantDeleteArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TenantPayload>
          }
          update: {
            args: Prisma.TenantUpdateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TenantPayload>
          }
          deleteMany: {
            args: Prisma.TenantDeleteManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateMany: {
            args: Prisma.TenantUpdateManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateManyAndReturn: {
            args: Prisma.TenantUpdateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TenantPayload>[]
          }
          upsert: {
            args: Prisma.TenantUpsertArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TenantPayload>
          }
          aggregate: {
            args: Prisma.TenantAggregateArgs<ExtArgs>
            result: $Utils.Optional<AggregateTenant>
          }
          groupBy: {
            args: Prisma.TenantGroupByArgs<ExtArgs>
            result: $Utils.Optional<TenantGroupByOutputType>[]
          }
          count: {
            args: Prisma.TenantCountArgs<ExtArgs>
            result: $Utils.Optional<TenantCountAggregateOutputType> | number
          }
        }
      }
      TenantInvoice: {
        payload: Prisma.$TenantInvoicePayload<ExtArgs>
        fields: Prisma.TenantInvoiceFieldRefs
        operations: {
          findUnique: {
            args: Prisma.TenantInvoiceFindUniqueArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TenantInvoicePayload> | null
          }
          findUniqueOrThrow: {
            args: Prisma.TenantInvoiceFindUniqueOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TenantInvoicePayload>
          }
          findFirst: {
            args: Prisma.TenantInvoiceFindFirstArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TenantInvoicePayload> | null
          }
          findFirstOrThrow: {
            args: Prisma.TenantInvoiceFindFirstOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TenantInvoicePayload>
          }
          findMany: {
            args: Prisma.TenantInvoiceFindManyArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TenantInvoicePayload>[]
          }
          create: {
            args: Prisma.TenantInvoiceCreateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TenantInvoicePayload>
          }
          createMany: {
            args: Prisma.TenantInvoiceCreateManyArgs<ExtArgs>
            result: BatchPayload
          }
          createManyAndReturn: {
            args: Prisma.TenantInvoiceCreateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TenantInvoicePayload>[]
          }
          delete: {
            args: Prisma.TenantInvoiceDeleteArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TenantInvoicePayload>
          }
          update: {
            args: Prisma.TenantInvoiceUpdateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TenantInvoicePayload>
          }
          deleteMany: {
            args: Prisma.TenantInvoiceDeleteManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateMany: {
            args: Prisma.TenantInvoiceUpdateManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateManyAndReturn: {
            args: Prisma.TenantInvoiceUpdateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TenantInvoicePayload>[]
          }
          upsert: {
            args: Prisma.TenantInvoiceUpsertArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TenantInvoicePayload>
          }
          aggregate: {
            args: Prisma.TenantInvoiceAggregateArgs<ExtArgs>
            result: $Utils.Optional<AggregateTenantInvoice>
          }
          groupBy: {
            args: Prisma.TenantInvoiceGroupByArgs<ExtArgs>
            result: $Utils.Optional<TenantInvoiceGroupByOutputType>[]
          }
          count: {
            args: Prisma.TenantInvoiceCountArgs<ExtArgs>
            result: $Utils.Optional<TenantInvoiceCountAggregateOutputType> | number
          }
        }
      }
      TenantPayment: {
        payload: Prisma.$TenantPaymentPayload<ExtArgs>
        fields: Prisma.TenantPaymentFieldRefs
        operations: {
          findUnique: {
            args: Prisma.TenantPaymentFindUniqueArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TenantPaymentPayload> | null
          }
          findUniqueOrThrow: {
            args: Prisma.TenantPaymentFindUniqueOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TenantPaymentPayload>
          }
          findFirst: {
            args: Prisma.TenantPaymentFindFirstArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TenantPaymentPayload> | null
          }
          findFirstOrThrow: {
            args: Prisma.TenantPaymentFindFirstOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TenantPaymentPayload>
          }
          findMany: {
            args: Prisma.TenantPaymentFindManyArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TenantPaymentPayload>[]
          }
          create: {
            args: Prisma.TenantPaymentCreateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TenantPaymentPayload>
          }
          createMany: {
            args: Prisma.TenantPaymentCreateManyArgs<ExtArgs>
            result: BatchPayload
          }
          createManyAndReturn: {
            args: Prisma.TenantPaymentCreateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TenantPaymentPayload>[]
          }
          delete: {
            args: Prisma.TenantPaymentDeleteArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TenantPaymentPayload>
          }
          update: {
            args: Prisma.TenantPaymentUpdateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TenantPaymentPayload>
          }
          deleteMany: {
            args: Prisma.TenantPaymentDeleteManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateMany: {
            args: Prisma.TenantPaymentUpdateManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateManyAndReturn: {
            args: Prisma.TenantPaymentUpdateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TenantPaymentPayload>[]
          }
          upsert: {
            args: Prisma.TenantPaymentUpsertArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TenantPaymentPayload>
          }
          aggregate: {
            args: Prisma.TenantPaymentAggregateArgs<ExtArgs>
            result: $Utils.Optional<AggregateTenantPayment>
          }
          groupBy: {
            args: Prisma.TenantPaymentGroupByArgs<ExtArgs>
            result: $Utils.Optional<TenantPaymentGroupByOutputType>[]
          }
          count: {
            args: Prisma.TenantPaymentCountArgs<ExtArgs>
            result: $Utils.Optional<TenantPaymentCountAggregateOutputType> | number
          }
        }
      }
      UserIndex: {
        payload: Prisma.$UserIndexPayload<ExtArgs>
        fields: Prisma.UserIndexFieldRefs
        operations: {
          findUnique: {
            args: Prisma.UserIndexFindUniqueArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$UserIndexPayload> | null
          }
          findUniqueOrThrow: {
            args: Prisma.UserIndexFindUniqueOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$UserIndexPayload>
          }
          findFirst: {
            args: Prisma.UserIndexFindFirstArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$UserIndexPayload> | null
          }
          findFirstOrThrow: {
            args: Prisma.UserIndexFindFirstOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$UserIndexPayload>
          }
          findMany: {
            args: Prisma.UserIndexFindManyArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$UserIndexPayload>[]
          }
          create: {
            args: Prisma.UserIndexCreateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$UserIndexPayload>
          }
          createMany: {
            args: Prisma.UserIndexCreateManyArgs<ExtArgs>
            result: BatchPayload
          }
          createManyAndReturn: {
            args: Prisma.UserIndexCreateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$UserIndexPayload>[]
          }
          delete: {
            args: Prisma.UserIndexDeleteArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$UserIndexPayload>
          }
          update: {
            args: Prisma.UserIndexUpdateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$UserIndexPayload>
          }
          deleteMany: {
            args: Prisma.UserIndexDeleteManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateMany: {
            args: Prisma.UserIndexUpdateManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateManyAndReturn: {
            args: Prisma.UserIndexUpdateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$UserIndexPayload>[]
          }
          upsert: {
            args: Prisma.UserIndexUpsertArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$UserIndexPayload>
          }
          aggregate: {
            args: Prisma.UserIndexAggregateArgs<ExtArgs>
            result: $Utils.Optional<AggregateUserIndex>
          }
          groupBy: {
            args: Prisma.UserIndexGroupByArgs<ExtArgs>
            result: $Utils.Optional<UserIndexGroupByOutputType>[]
          }
          count: {
            args: Prisma.UserIndexCountArgs<ExtArgs>
            result: $Utils.Optional<UserIndexCountAggregateOutputType> | number
          }
        }
      }
      OperatorAlias: {
        payload: Prisma.$OperatorAliasPayload<ExtArgs>
        fields: Prisma.OperatorAliasFieldRefs
        operations: {
          findUnique: {
            args: Prisma.OperatorAliasFindUniqueArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$OperatorAliasPayload> | null
          }
          findUniqueOrThrow: {
            args: Prisma.OperatorAliasFindUniqueOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$OperatorAliasPayload>
          }
          findFirst: {
            args: Prisma.OperatorAliasFindFirstArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$OperatorAliasPayload> | null
          }
          findFirstOrThrow: {
            args: Prisma.OperatorAliasFindFirstOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$OperatorAliasPayload>
          }
          findMany: {
            args: Prisma.OperatorAliasFindManyArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$OperatorAliasPayload>[]
          }
          create: {
            args: Prisma.OperatorAliasCreateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$OperatorAliasPayload>
          }
          createMany: {
            args: Prisma.OperatorAliasCreateManyArgs<ExtArgs>
            result: BatchPayload
          }
          createManyAndReturn: {
            args: Prisma.OperatorAliasCreateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$OperatorAliasPayload>[]
          }
          delete: {
            args: Prisma.OperatorAliasDeleteArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$OperatorAliasPayload>
          }
          update: {
            args: Prisma.OperatorAliasUpdateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$OperatorAliasPayload>
          }
          deleteMany: {
            args: Prisma.OperatorAliasDeleteManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateMany: {
            args: Prisma.OperatorAliasUpdateManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateManyAndReturn: {
            args: Prisma.OperatorAliasUpdateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$OperatorAliasPayload>[]
          }
          upsert: {
            args: Prisma.OperatorAliasUpsertArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$OperatorAliasPayload>
          }
          aggregate: {
            args: Prisma.OperatorAliasAggregateArgs<ExtArgs>
            result: $Utils.Optional<AggregateOperatorAlias>
          }
          groupBy: {
            args: Prisma.OperatorAliasGroupByArgs<ExtArgs>
            result: $Utils.Optional<OperatorAliasGroupByOutputType>[]
          }
          count: {
            args: Prisma.OperatorAliasCountArgs<ExtArgs>
            result: $Utils.Optional<OperatorAliasCountAggregateOutputType> | number
          }
        }
      }
    }
  } & {
    other: {
      payload: any
      operations: {
        $executeRaw: {
          args: [query: TemplateStringsArray | Prisma.Sql, ...values: any[]],
          result: any
        }
        $executeRawUnsafe: {
          args: [query: string, ...values: any[]],
          result: any
        }
        $queryRaw: {
          args: [query: TemplateStringsArray | Prisma.Sql, ...values: any[]],
          result: any
        }
        $queryRawUnsafe: {
          args: [query: string, ...values: any[]],
          result: any
        }
      }
    }
  }
  export const defineExtension: $Extensions.ExtendsHook<"define", Prisma.TypeMapCb, $Extensions.DefaultArgs>
  export type DefaultPrismaClient = PrismaClient
  export type ErrorFormat = 'pretty' | 'colorless' | 'minimal'
  export interface PrismaClientOptions {
    /**
     * Overwrites the datasource url from your schema.prisma file
     */
    datasources?: Datasources
    /**
     * Overwrites the datasource url from your schema.prisma file
     */
    datasourceUrl?: string
    /**
     * @default "colorless"
     */
    errorFormat?: ErrorFormat
    /**
     * @example
     * ```
     * // Shorthand for `emit: 'stdout'`
     * log: ['query', 'info', 'warn', 'error']
     * 
     * // Emit as events only
     * log: [
     *   { emit: 'event', level: 'query' },
     *   { emit: 'event', level: 'info' },
     *   { emit: 'event', level: 'warn' }
     *   { emit: 'event', level: 'error' }
     * ]
     * 
     * / Emit as events and log to stdout
     * og: [
     *  { emit: 'stdout', level: 'query' },
     *  { emit: 'stdout', level: 'info' },
     *  { emit: 'stdout', level: 'warn' }
     *  { emit: 'stdout', level: 'error' }
     * 
     * ```
     * Read more in our [docs](https://www.prisma.io/docs/reference/tools-and-interfaces/prisma-client/logging#the-log-option).
     */
    log?: (LogLevel | LogDefinition)[]
    /**
     * The default values for transactionOptions
     * maxWait ?= 2000
     * timeout ?= 5000
     */
    transactionOptions?: {
      maxWait?: number
      timeout?: number
      isolationLevel?: Prisma.TransactionIsolationLevel
    }
    /**
     * Instance of a Driver Adapter, e.g., like one provided by `@prisma/adapter-planetscale`
     */
    adapter?: runtime.SqlDriverAdapterFactory | null
    /**
     * Global configuration for omitting model fields by default.
     * 
     * @example
     * ```
     * const prisma = new PrismaClient({
     *   omit: {
     *     user: {
     *       password: true
     *     }
     *   }
     * })
     * ```
     */
    omit?: Prisma.GlobalOmitConfig
  }
  export type GlobalOmitConfig = {
    plan?: PlanOmit
    tenant?: TenantOmit
    tenantInvoice?: TenantInvoiceOmit
    tenantPayment?: TenantPaymentOmit
    userIndex?: UserIndexOmit
    operatorAlias?: OperatorAliasOmit
  }

  /* Types for Logging */
  export type LogLevel = 'info' | 'query' | 'warn' | 'error'
  export type LogDefinition = {
    level: LogLevel
    emit: 'stdout' | 'event'
  }

  export type CheckIsLogLevel<T> = T extends LogLevel ? T : never;

  export type GetLogType<T> = CheckIsLogLevel<
    T extends LogDefinition ? T['level'] : T
  >;

  export type GetEvents<T extends any[]> = T extends Array<LogLevel | LogDefinition>
    ? GetLogType<T[number]>
    : never;

  export type QueryEvent = {
    timestamp: Date
    query: string
    params: string
    duration: number
    target: string
  }

  export type LogEvent = {
    timestamp: Date
    message: string
    target: string
  }
  /* End Types for Logging */


  export type PrismaAction =
    | 'findUnique'
    | 'findUniqueOrThrow'
    | 'findMany'
    | 'findFirst'
    | 'findFirstOrThrow'
    | 'create'
    | 'createMany'
    | 'createManyAndReturn'
    | 'update'
    | 'updateMany'
    | 'updateManyAndReturn'
    | 'upsert'
    | 'delete'
    | 'deleteMany'
    | 'executeRaw'
    | 'queryRaw'
    | 'aggregate'
    | 'count'
    | 'runCommandRaw'
    | 'findRaw'
    | 'groupBy'

  // tested in getLogLevel.test.ts
  export function getLogLevel(log: Array<LogLevel | LogDefinition>): LogLevel | undefined;

  /**
   * `PrismaClient` proxy available in interactive transactions.
   */
  export type TransactionClient = Omit<Prisma.DefaultPrismaClient, runtime.ITXClientDenyList>

  export type Datasource = {
    url?: string
  }

  /**
   * Count Types
   */


  /**
   * Count Type TenantCountOutputType
   */

  export type TenantCountOutputType = {
    indexEntries: number
    invoices: number
  }

  export type TenantCountOutputTypeSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    indexEntries?: boolean | TenantCountOutputTypeCountIndexEntriesArgs
    invoices?: boolean | TenantCountOutputTypeCountInvoicesArgs
  }

  // Custom InputTypes
  /**
   * TenantCountOutputType without action
   */
  export type TenantCountOutputTypeDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TenantCountOutputType
     */
    select?: TenantCountOutputTypeSelect<ExtArgs> | null
  }

  /**
   * TenantCountOutputType without action
   */
  export type TenantCountOutputTypeCountIndexEntriesArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: UserIndexWhereInput
  }

  /**
   * TenantCountOutputType without action
   */
  export type TenantCountOutputTypeCountInvoicesArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: TenantInvoiceWhereInput
  }


  /**
   * Count Type TenantInvoiceCountOutputType
   */

  export type TenantInvoiceCountOutputType = {
    payments: number
  }

  export type TenantInvoiceCountOutputTypeSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    payments?: boolean | TenantInvoiceCountOutputTypeCountPaymentsArgs
  }

  // Custom InputTypes
  /**
   * TenantInvoiceCountOutputType without action
   */
  export type TenantInvoiceCountOutputTypeDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TenantInvoiceCountOutputType
     */
    select?: TenantInvoiceCountOutputTypeSelect<ExtArgs> | null
  }

  /**
   * TenantInvoiceCountOutputType without action
   */
  export type TenantInvoiceCountOutputTypeCountPaymentsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: TenantPaymentWhereInput
  }


  /**
   * Models
   */

  /**
   * Model Plan
   */

  export type AggregatePlan = {
    _count: PlanCountAggregateOutputType | null
    _avg: PlanAvgAggregateOutputType | null
    _sum: PlanSumAggregateOutputType | null
    _min: PlanMinAggregateOutputType | null
    _max: PlanMaxAggregateOutputType | null
  }

  export type PlanAvgAggregateOutputType = {
    pricePerStudentPerTermCents: number | null
    maxStudents: number | null
    trialDays: number | null
    sortOrder: number | null
  }

  export type PlanSumAggregateOutputType = {
    pricePerStudentPerTermCents: number | null
    maxStudents: number | null
    trialDays: number | null
    sortOrder: number | null
  }

  export type PlanMinAggregateOutputType = {
    id: string | null
    code: string | null
    name: string | null
    description: string | null
    pricePerStudentPerTermCents: number | null
    moduleCodes: string | null
    maxStudents: number | null
    trialDays: number | null
    features: string | null
    active: boolean | null
    sortOrder: number | null
    createdAt: Date | null
    updatedAt: Date | null
  }

  export type PlanMaxAggregateOutputType = {
    id: string | null
    code: string | null
    name: string | null
    description: string | null
    pricePerStudentPerTermCents: number | null
    moduleCodes: string | null
    maxStudents: number | null
    trialDays: number | null
    features: string | null
    active: boolean | null
    sortOrder: number | null
    createdAt: Date | null
    updatedAt: Date | null
  }

  export type PlanCountAggregateOutputType = {
    id: number
    code: number
    name: number
    description: number
    pricePerStudentPerTermCents: number
    moduleCodes: number
    maxStudents: number
    trialDays: number
    features: number
    active: number
    sortOrder: number
    createdAt: number
    updatedAt: number
    _all: number
  }


  export type PlanAvgAggregateInputType = {
    pricePerStudentPerTermCents?: true
    maxStudents?: true
    trialDays?: true
    sortOrder?: true
  }

  export type PlanSumAggregateInputType = {
    pricePerStudentPerTermCents?: true
    maxStudents?: true
    trialDays?: true
    sortOrder?: true
  }

  export type PlanMinAggregateInputType = {
    id?: true
    code?: true
    name?: true
    description?: true
    pricePerStudentPerTermCents?: true
    moduleCodes?: true
    maxStudents?: true
    trialDays?: true
    features?: true
    active?: true
    sortOrder?: true
    createdAt?: true
    updatedAt?: true
  }

  export type PlanMaxAggregateInputType = {
    id?: true
    code?: true
    name?: true
    description?: true
    pricePerStudentPerTermCents?: true
    moduleCodes?: true
    maxStudents?: true
    trialDays?: true
    features?: true
    active?: true
    sortOrder?: true
    createdAt?: true
    updatedAt?: true
  }

  export type PlanCountAggregateInputType = {
    id?: true
    code?: true
    name?: true
    description?: true
    pricePerStudentPerTermCents?: true
    moduleCodes?: true
    maxStudents?: true
    trialDays?: true
    features?: true
    active?: true
    sortOrder?: true
    createdAt?: true
    updatedAt?: true
    _all?: true
  }

  export type PlanAggregateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which Plan to aggregate.
     */
    where?: PlanWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Plans to fetch.
     */
    orderBy?: PlanOrderByWithRelationInput | PlanOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the start position
     */
    cursor?: PlanWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Plans from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Plans.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Count returned Plans
    **/
    _count?: true | PlanCountAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to average
    **/
    _avg?: PlanAvgAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to sum
    **/
    _sum?: PlanSumAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the minimum value
    **/
    _min?: PlanMinAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the maximum value
    **/
    _max?: PlanMaxAggregateInputType
  }

  export type GetPlanAggregateType<T extends PlanAggregateArgs> = {
        [P in keyof T & keyof AggregatePlan]: P extends '_count' | 'count'
      ? T[P] extends true
        ? number
        : GetScalarType<T[P], AggregatePlan[P]>
      : GetScalarType<T[P], AggregatePlan[P]>
  }




  export type PlanGroupByArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: PlanWhereInput
    orderBy?: PlanOrderByWithAggregationInput | PlanOrderByWithAggregationInput[]
    by: PlanScalarFieldEnum[] | PlanScalarFieldEnum
    having?: PlanScalarWhereWithAggregatesInput
    take?: number
    skip?: number
    _count?: PlanCountAggregateInputType | true
    _avg?: PlanAvgAggregateInputType
    _sum?: PlanSumAggregateInputType
    _min?: PlanMinAggregateInputType
    _max?: PlanMaxAggregateInputType
  }

  export type PlanGroupByOutputType = {
    id: string
    code: string
    name: string
    description: string
    pricePerStudentPerTermCents: number
    moduleCodes: string
    maxStudents: number | null
    trialDays: number
    features: string
    active: boolean
    sortOrder: number
    createdAt: Date
    updatedAt: Date
    _count: PlanCountAggregateOutputType | null
    _avg: PlanAvgAggregateOutputType | null
    _sum: PlanSumAggregateOutputType | null
    _min: PlanMinAggregateOutputType | null
    _max: PlanMaxAggregateOutputType | null
  }

  type GetPlanGroupByPayload<T extends PlanGroupByArgs> = Prisma.PrismaPromise<
    Array<
      PickEnumerable<PlanGroupByOutputType, T['by']> &
        {
          [P in ((keyof T) & (keyof PlanGroupByOutputType))]: P extends '_count'
            ? T[P] extends boolean
              ? number
              : GetScalarType<T[P], PlanGroupByOutputType[P]>
            : GetScalarType<T[P], PlanGroupByOutputType[P]>
        }
      >
    >


  export type PlanSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    code?: boolean
    name?: boolean
    description?: boolean
    pricePerStudentPerTermCents?: boolean
    moduleCodes?: boolean
    maxStudents?: boolean
    trialDays?: boolean
    features?: boolean
    active?: boolean
    sortOrder?: boolean
    createdAt?: boolean
    updatedAt?: boolean
  }, ExtArgs["result"]["plan"]>

  export type PlanSelectCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    code?: boolean
    name?: boolean
    description?: boolean
    pricePerStudentPerTermCents?: boolean
    moduleCodes?: boolean
    maxStudents?: boolean
    trialDays?: boolean
    features?: boolean
    active?: boolean
    sortOrder?: boolean
    createdAt?: boolean
    updatedAt?: boolean
  }, ExtArgs["result"]["plan"]>

  export type PlanSelectUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    code?: boolean
    name?: boolean
    description?: boolean
    pricePerStudentPerTermCents?: boolean
    moduleCodes?: boolean
    maxStudents?: boolean
    trialDays?: boolean
    features?: boolean
    active?: boolean
    sortOrder?: boolean
    createdAt?: boolean
    updatedAt?: boolean
  }, ExtArgs["result"]["plan"]>

  export type PlanSelectScalar = {
    id?: boolean
    code?: boolean
    name?: boolean
    description?: boolean
    pricePerStudentPerTermCents?: boolean
    moduleCodes?: boolean
    maxStudents?: boolean
    trialDays?: boolean
    features?: boolean
    active?: boolean
    sortOrder?: boolean
    createdAt?: boolean
    updatedAt?: boolean
  }

  export type PlanOmit<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetOmit<"id" | "code" | "name" | "description" | "pricePerStudentPerTermCents" | "moduleCodes" | "maxStudents" | "trialDays" | "features" | "active" | "sortOrder" | "createdAt" | "updatedAt", ExtArgs["result"]["plan"]>

  export type $PlanPayload<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    name: "Plan"
    objects: {}
    scalars: $Extensions.GetPayloadResult<{
      id: string
      code: string
      name: string
      description: string
      pricePerStudentPerTermCents: number
      moduleCodes: string
      maxStudents: number | null
      trialDays: number
      features: string
      active: boolean
      sortOrder: number
      createdAt: Date
      updatedAt: Date
    }, ExtArgs["result"]["plan"]>
    composites: {}
  }

  type PlanGetPayload<S extends boolean | null | undefined | PlanDefaultArgs> = $Result.GetResult<Prisma.$PlanPayload, S>

  type PlanCountArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> =
    Omit<PlanFindManyArgs, 'select' | 'include' | 'distinct' | 'omit'> & {
      select?: PlanCountAggregateInputType | true
    }

  export interface PlanDelegate<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> {
    [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['model']['Plan'], meta: { name: 'Plan' } }
    /**
     * Find zero or one Plan that matches the filter.
     * @param {PlanFindUniqueArgs} args - Arguments to find a Plan
     * @example
     * // Get one Plan
     * const plan = await prisma.plan.findUnique({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUnique<T extends PlanFindUniqueArgs>(args: SelectSubset<T, PlanFindUniqueArgs<ExtArgs>>): Prisma__PlanClient<$Result.GetResult<Prisma.$PlanPayload<ExtArgs>, T, "findUnique", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find one Plan that matches the filter or throw an error with `error.code='P2025'`
     * if no matches were found.
     * @param {PlanFindUniqueOrThrowArgs} args - Arguments to find a Plan
     * @example
     * // Get one Plan
     * const plan = await prisma.plan.findUniqueOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUniqueOrThrow<T extends PlanFindUniqueOrThrowArgs>(args: SelectSubset<T, PlanFindUniqueOrThrowArgs<ExtArgs>>): Prisma__PlanClient<$Result.GetResult<Prisma.$PlanPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first Plan that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {PlanFindFirstArgs} args - Arguments to find a Plan
     * @example
     * // Get one Plan
     * const plan = await prisma.plan.findFirst({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirst<T extends PlanFindFirstArgs>(args?: SelectSubset<T, PlanFindFirstArgs<ExtArgs>>): Prisma__PlanClient<$Result.GetResult<Prisma.$PlanPayload<ExtArgs>, T, "findFirst", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first Plan that matches the filter or
     * throw `PrismaKnownClientError` with `P2025` code if no matches were found.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {PlanFindFirstOrThrowArgs} args - Arguments to find a Plan
     * @example
     * // Get one Plan
     * const plan = await prisma.plan.findFirstOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirstOrThrow<T extends PlanFindFirstOrThrowArgs>(args?: SelectSubset<T, PlanFindFirstOrThrowArgs<ExtArgs>>): Prisma__PlanClient<$Result.GetResult<Prisma.$PlanPayload<ExtArgs>, T, "findFirstOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find zero or more Plans that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {PlanFindManyArgs} args - Arguments to filter and select certain fields only.
     * @example
     * // Get all Plans
     * const plans = await prisma.plan.findMany()
     * 
     * // Get first 10 Plans
     * const plans = await prisma.plan.findMany({ take: 10 })
     * 
     * // Only select the `id`
     * const planWithIdOnly = await prisma.plan.findMany({ select: { id: true } })
     * 
     */
    findMany<T extends PlanFindManyArgs>(args?: SelectSubset<T, PlanFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$PlanPayload<ExtArgs>, T, "findMany", GlobalOmitOptions>>

    /**
     * Create a Plan.
     * @param {PlanCreateArgs} args - Arguments to create a Plan.
     * @example
     * // Create one Plan
     * const Plan = await prisma.plan.create({
     *   data: {
     *     // ... data to create a Plan
     *   }
     * })
     * 
     */
    create<T extends PlanCreateArgs>(args: SelectSubset<T, PlanCreateArgs<ExtArgs>>): Prisma__PlanClient<$Result.GetResult<Prisma.$PlanPayload<ExtArgs>, T, "create", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Create many Plans.
     * @param {PlanCreateManyArgs} args - Arguments to create many Plans.
     * @example
     * // Create many Plans
     * const plan = await prisma.plan.createMany({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     *     
     */
    createMany<T extends PlanCreateManyArgs>(args?: SelectSubset<T, PlanCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create many Plans and returns the data saved in the database.
     * @param {PlanCreateManyAndReturnArgs} args - Arguments to create many Plans.
     * @example
     * // Create many Plans
     * const plan = await prisma.plan.createManyAndReturn({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Create many Plans and only return the `id`
     * const planWithIdOnly = await prisma.plan.createManyAndReturn({
     *   select: { id: true },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    createManyAndReturn<T extends PlanCreateManyAndReturnArgs>(args?: SelectSubset<T, PlanCreateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$PlanPayload<ExtArgs>, T, "createManyAndReturn", GlobalOmitOptions>>

    /**
     * Delete a Plan.
     * @param {PlanDeleteArgs} args - Arguments to delete one Plan.
     * @example
     * // Delete one Plan
     * const Plan = await prisma.plan.delete({
     *   where: {
     *     // ... filter to delete one Plan
     *   }
     * })
     * 
     */
    delete<T extends PlanDeleteArgs>(args: SelectSubset<T, PlanDeleteArgs<ExtArgs>>): Prisma__PlanClient<$Result.GetResult<Prisma.$PlanPayload<ExtArgs>, T, "delete", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Update one Plan.
     * @param {PlanUpdateArgs} args - Arguments to update one Plan.
     * @example
     * // Update one Plan
     * const plan = await prisma.plan.update({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    update<T extends PlanUpdateArgs>(args: SelectSubset<T, PlanUpdateArgs<ExtArgs>>): Prisma__PlanClient<$Result.GetResult<Prisma.$PlanPayload<ExtArgs>, T, "update", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Delete zero or more Plans.
     * @param {PlanDeleteManyArgs} args - Arguments to filter Plans to delete.
     * @example
     * // Delete a few Plans
     * const { count } = await prisma.plan.deleteMany({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     * 
     */
    deleteMany<T extends PlanDeleteManyArgs>(args?: SelectSubset<T, PlanDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more Plans.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {PlanUpdateManyArgs} args - Arguments to update one or more rows.
     * @example
     * // Update many Plans
     * const plan = await prisma.plan.updateMany({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    updateMany<T extends PlanUpdateManyArgs>(args: SelectSubset<T, PlanUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more Plans and returns the data updated in the database.
     * @param {PlanUpdateManyAndReturnArgs} args - Arguments to update many Plans.
     * @example
     * // Update many Plans
     * const plan = await prisma.plan.updateManyAndReturn({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Update zero or more Plans and only return the `id`
     * const planWithIdOnly = await prisma.plan.updateManyAndReturn({
     *   select: { id: true },
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    updateManyAndReturn<T extends PlanUpdateManyAndReturnArgs>(args: SelectSubset<T, PlanUpdateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$PlanPayload<ExtArgs>, T, "updateManyAndReturn", GlobalOmitOptions>>

    /**
     * Create or update one Plan.
     * @param {PlanUpsertArgs} args - Arguments to update or create a Plan.
     * @example
     * // Update or create a Plan
     * const plan = await prisma.plan.upsert({
     *   create: {
     *     // ... data to create a Plan
     *   },
     *   update: {
     *     // ... in case it already exists, update
     *   },
     *   where: {
     *     // ... the filter for the Plan we want to update
     *   }
     * })
     */
    upsert<T extends PlanUpsertArgs>(args: SelectSubset<T, PlanUpsertArgs<ExtArgs>>): Prisma__PlanClient<$Result.GetResult<Prisma.$PlanPayload<ExtArgs>, T, "upsert", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>


    /**
     * Count the number of Plans.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {PlanCountArgs} args - Arguments to filter Plans to count.
     * @example
     * // Count the number of Plans
     * const count = await prisma.plan.count({
     *   where: {
     *     // ... the filter for the Plans we want to count
     *   }
     * })
    **/
    count<T extends PlanCountArgs>(
      args?: Subset<T, PlanCountArgs>,
    ): Prisma.PrismaPromise<
      T extends $Utils.Record<'select', any>
        ? T['select'] extends true
          ? number
          : GetScalarType<T['select'], PlanCountAggregateOutputType>
        : number
    >

    /**
     * Allows you to perform aggregations operations on a Plan.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {PlanAggregateArgs} args - Select which aggregations you would like to apply and on what fields.
     * @example
     * // Ordered by age ascending
     * // Where email contains prisma.io
     * // Limited to the 10 users
     * const aggregations = await prisma.user.aggregate({
     *   _avg: {
     *     age: true,
     *   },
     *   where: {
     *     email: {
     *       contains: "prisma.io",
     *     },
     *   },
     *   orderBy: {
     *     age: "asc",
     *   },
     *   take: 10,
     * })
    **/
    aggregate<T extends PlanAggregateArgs>(args: Subset<T, PlanAggregateArgs>): Prisma.PrismaPromise<GetPlanAggregateType<T>>

    /**
     * Group by Plan.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {PlanGroupByArgs} args - Group by arguments.
     * @example
     * // Group by city, order by createdAt, get count
     * const result = await prisma.user.groupBy({
     *   by: ['city', 'createdAt'],
     *   orderBy: {
     *     createdAt: true
     *   },
     *   _count: {
     *     _all: true
     *   },
     * })
     * 
    **/
    groupBy<
      T extends PlanGroupByArgs,
      HasSelectOrTake extends Or<
        Extends<'skip', Keys<T>>,
        Extends<'take', Keys<T>>
      >,
      OrderByArg extends True extends HasSelectOrTake
        ? { orderBy: PlanGroupByArgs['orderBy'] }
        : { orderBy?: PlanGroupByArgs['orderBy'] },
      OrderFields extends ExcludeUnderscoreKeys<Keys<MaybeTupleToUnion<T['orderBy']>>>,
      ByFields extends MaybeTupleToUnion<T['by']>,
      ByValid extends Has<ByFields, OrderFields>,
      HavingFields extends GetHavingFields<T['having']>,
      HavingValid extends Has<ByFields, HavingFields>,
      ByEmpty extends T['by'] extends never[] ? True : False,
      InputErrors extends ByEmpty extends True
      ? `Error: "by" must not be empty.`
      : HavingValid extends False
      ? {
          [P in HavingFields]: P extends ByFields
            ? never
            : P extends string
            ? `Error: Field "${P}" used in "having" needs to be provided in "by".`
            : [
                Error,
                'Field ',
                P,
                ` in "having" needs to be provided in "by"`,
              ]
        }[HavingFields]
      : 'take' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "take", you also need to provide "orderBy"'
      : 'skip' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "skip", you also need to provide "orderBy"'
      : ByValid extends True
      ? {}
      : {
          [P in OrderFields]: P extends ByFields
            ? never
            : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
        }[OrderFields]
    >(args: SubsetIntersection<T, PlanGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetPlanGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>
  /**
   * Fields of the Plan model
   */
  readonly fields: PlanFieldRefs;
  }

  /**
   * The delegate class that acts as a "Promise-like" for Plan.
   * Why is this prefixed with `Prisma__`?
   * Because we want to prevent naming conflicts as mentioned in
   * https://github.com/prisma/prisma-client-js/issues/707
   */
  export interface Prisma__PlanClient<T, Null = never, ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise"
    /**
     * Attaches callbacks for the resolution and/or rejection of the Promise.
     * @param onfulfilled The callback to execute when the Promise is resolved.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of which ever callback is executed.
     */
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): $Utils.JsPromise<TResult1 | TResult2>
    /**
     * Attaches a callback for only the rejection of the Promise.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of the callback.
     */
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): $Utils.JsPromise<T | TResult>
    /**
     * Attaches a callback that is invoked when the Promise is settled (fulfilled or rejected). The
     * resolved value cannot be modified from the callback.
     * @param onfinally The callback to execute when the Promise is settled (fulfilled or rejected).
     * @returns A Promise for the completion of the callback.
     */
    finally(onfinally?: (() => void) | undefined | null): $Utils.JsPromise<T>
  }




  /**
   * Fields of the Plan model
   */
  interface PlanFieldRefs {
    readonly id: FieldRef<"Plan", 'String'>
    readonly code: FieldRef<"Plan", 'String'>
    readonly name: FieldRef<"Plan", 'String'>
    readonly description: FieldRef<"Plan", 'String'>
    readonly pricePerStudentPerTermCents: FieldRef<"Plan", 'Int'>
    readonly moduleCodes: FieldRef<"Plan", 'String'>
    readonly maxStudents: FieldRef<"Plan", 'Int'>
    readonly trialDays: FieldRef<"Plan", 'Int'>
    readonly features: FieldRef<"Plan", 'String'>
    readonly active: FieldRef<"Plan", 'Boolean'>
    readonly sortOrder: FieldRef<"Plan", 'Int'>
    readonly createdAt: FieldRef<"Plan", 'DateTime'>
    readonly updatedAt: FieldRef<"Plan", 'DateTime'>
  }
    

  // Custom InputTypes
  /**
   * Plan findUnique
   */
  export type PlanFindUniqueArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Plan
     */
    select?: PlanSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Plan
     */
    omit?: PlanOmit<ExtArgs> | null
    /**
     * Filter, which Plan to fetch.
     */
    where: PlanWhereUniqueInput
  }

  /**
   * Plan findUniqueOrThrow
   */
  export type PlanFindUniqueOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Plan
     */
    select?: PlanSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Plan
     */
    omit?: PlanOmit<ExtArgs> | null
    /**
     * Filter, which Plan to fetch.
     */
    where: PlanWhereUniqueInput
  }

  /**
   * Plan findFirst
   */
  export type PlanFindFirstArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Plan
     */
    select?: PlanSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Plan
     */
    omit?: PlanOmit<ExtArgs> | null
    /**
     * Filter, which Plan to fetch.
     */
    where?: PlanWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Plans to fetch.
     */
    orderBy?: PlanOrderByWithRelationInput | PlanOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for Plans.
     */
    cursor?: PlanWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Plans from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Plans.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of Plans.
     */
    distinct?: PlanScalarFieldEnum | PlanScalarFieldEnum[]
  }

  /**
   * Plan findFirstOrThrow
   */
  export type PlanFindFirstOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Plan
     */
    select?: PlanSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Plan
     */
    omit?: PlanOmit<ExtArgs> | null
    /**
     * Filter, which Plan to fetch.
     */
    where?: PlanWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Plans to fetch.
     */
    orderBy?: PlanOrderByWithRelationInput | PlanOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for Plans.
     */
    cursor?: PlanWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Plans from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Plans.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of Plans.
     */
    distinct?: PlanScalarFieldEnum | PlanScalarFieldEnum[]
  }

  /**
   * Plan findMany
   */
  export type PlanFindManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Plan
     */
    select?: PlanSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Plan
     */
    omit?: PlanOmit<ExtArgs> | null
    /**
     * Filter, which Plans to fetch.
     */
    where?: PlanWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Plans to fetch.
     */
    orderBy?: PlanOrderByWithRelationInput | PlanOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for listing Plans.
     */
    cursor?: PlanWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Plans from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Plans.
     */
    skip?: number
    distinct?: PlanScalarFieldEnum | PlanScalarFieldEnum[]
  }

  /**
   * Plan create
   */
  export type PlanCreateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Plan
     */
    select?: PlanSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Plan
     */
    omit?: PlanOmit<ExtArgs> | null
    /**
     * The data needed to create a Plan.
     */
    data: XOR<PlanCreateInput, PlanUncheckedCreateInput>
  }

  /**
   * Plan createMany
   */
  export type PlanCreateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to create many Plans.
     */
    data: PlanCreateManyInput | PlanCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * Plan createManyAndReturn
   */
  export type PlanCreateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Plan
     */
    select?: PlanSelectCreateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the Plan
     */
    omit?: PlanOmit<ExtArgs> | null
    /**
     * The data used to create many Plans.
     */
    data: PlanCreateManyInput | PlanCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * Plan update
   */
  export type PlanUpdateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Plan
     */
    select?: PlanSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Plan
     */
    omit?: PlanOmit<ExtArgs> | null
    /**
     * The data needed to update a Plan.
     */
    data: XOR<PlanUpdateInput, PlanUncheckedUpdateInput>
    /**
     * Choose, which Plan to update.
     */
    where: PlanWhereUniqueInput
  }

  /**
   * Plan updateMany
   */
  export type PlanUpdateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to update Plans.
     */
    data: XOR<PlanUpdateManyMutationInput, PlanUncheckedUpdateManyInput>
    /**
     * Filter which Plans to update
     */
    where?: PlanWhereInput
    /**
     * Limit how many Plans to update.
     */
    limit?: number
  }

  /**
   * Plan updateManyAndReturn
   */
  export type PlanUpdateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Plan
     */
    select?: PlanSelectUpdateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the Plan
     */
    omit?: PlanOmit<ExtArgs> | null
    /**
     * The data used to update Plans.
     */
    data: XOR<PlanUpdateManyMutationInput, PlanUncheckedUpdateManyInput>
    /**
     * Filter which Plans to update
     */
    where?: PlanWhereInput
    /**
     * Limit how many Plans to update.
     */
    limit?: number
  }

  /**
   * Plan upsert
   */
  export type PlanUpsertArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Plan
     */
    select?: PlanSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Plan
     */
    omit?: PlanOmit<ExtArgs> | null
    /**
     * The filter to search for the Plan to update in case it exists.
     */
    where: PlanWhereUniqueInput
    /**
     * In case the Plan found by the `where` argument doesn't exist, create a new Plan with this data.
     */
    create: XOR<PlanCreateInput, PlanUncheckedCreateInput>
    /**
     * In case the Plan was found with the provided `where` argument, update it with this data.
     */
    update: XOR<PlanUpdateInput, PlanUncheckedUpdateInput>
  }

  /**
   * Plan delete
   */
  export type PlanDeleteArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Plan
     */
    select?: PlanSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Plan
     */
    omit?: PlanOmit<ExtArgs> | null
    /**
     * Filter which Plan to delete.
     */
    where: PlanWhereUniqueInput
  }

  /**
   * Plan deleteMany
   */
  export type PlanDeleteManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which Plans to delete
     */
    where?: PlanWhereInput
    /**
     * Limit how many Plans to delete.
     */
    limit?: number
  }

  /**
   * Plan without action
   */
  export type PlanDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Plan
     */
    select?: PlanSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Plan
     */
    omit?: PlanOmit<ExtArgs> | null
  }


  /**
   * Model Tenant
   */

  export type AggregateTenant = {
    _count: TenantCountAggregateOutputType | null
    _min: TenantMinAggregateOutputType | null
    _max: TenantMaxAggregateOutputType | null
  }

  export type TenantMinAggregateOutputType = {
    id: string | null
    slug: string | null
    name: string | null
    dbName: string | null
    kind: string | null
    status: string | null
    planCode: string | null
    adminName: string | null
    adminEmail: string | null
    adminPhone: string | null
    town: string | null
    region: string | null
    trialStart: Date | null
    trialEnd: Date | null
    createdAt: Date | null
    updatedAt: Date | null
  }

  export type TenantMaxAggregateOutputType = {
    id: string | null
    slug: string | null
    name: string | null
    dbName: string | null
    kind: string | null
    status: string | null
    planCode: string | null
    adminName: string | null
    adminEmail: string | null
    adminPhone: string | null
    town: string | null
    region: string | null
    trialStart: Date | null
    trialEnd: Date | null
    createdAt: Date | null
    updatedAt: Date | null
  }

  export type TenantCountAggregateOutputType = {
    id: number
    slug: number
    name: number
    dbName: number
    kind: number
    status: number
    planCode: number
    adminName: number
    adminEmail: number
    adminPhone: number
    town: number
    region: number
    trialStart: number
    trialEnd: number
    createdAt: number
    updatedAt: number
    _all: number
  }


  export type TenantMinAggregateInputType = {
    id?: true
    slug?: true
    name?: true
    dbName?: true
    kind?: true
    status?: true
    planCode?: true
    adminName?: true
    adminEmail?: true
    adminPhone?: true
    town?: true
    region?: true
    trialStart?: true
    trialEnd?: true
    createdAt?: true
    updatedAt?: true
  }

  export type TenantMaxAggregateInputType = {
    id?: true
    slug?: true
    name?: true
    dbName?: true
    kind?: true
    status?: true
    planCode?: true
    adminName?: true
    adminEmail?: true
    adminPhone?: true
    town?: true
    region?: true
    trialStart?: true
    trialEnd?: true
    createdAt?: true
    updatedAt?: true
  }

  export type TenantCountAggregateInputType = {
    id?: true
    slug?: true
    name?: true
    dbName?: true
    kind?: true
    status?: true
    planCode?: true
    adminName?: true
    adminEmail?: true
    adminPhone?: true
    town?: true
    region?: true
    trialStart?: true
    trialEnd?: true
    createdAt?: true
    updatedAt?: true
    _all?: true
  }

  export type TenantAggregateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which Tenant to aggregate.
     */
    where?: TenantWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Tenants to fetch.
     */
    orderBy?: TenantOrderByWithRelationInput | TenantOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the start position
     */
    cursor?: TenantWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Tenants from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Tenants.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Count returned Tenants
    **/
    _count?: true | TenantCountAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the minimum value
    **/
    _min?: TenantMinAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the maximum value
    **/
    _max?: TenantMaxAggregateInputType
  }

  export type GetTenantAggregateType<T extends TenantAggregateArgs> = {
        [P in keyof T & keyof AggregateTenant]: P extends '_count' | 'count'
      ? T[P] extends true
        ? number
        : GetScalarType<T[P], AggregateTenant[P]>
      : GetScalarType<T[P], AggregateTenant[P]>
  }




  export type TenantGroupByArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: TenantWhereInput
    orderBy?: TenantOrderByWithAggregationInput | TenantOrderByWithAggregationInput[]
    by: TenantScalarFieldEnum[] | TenantScalarFieldEnum
    having?: TenantScalarWhereWithAggregatesInput
    take?: number
    skip?: number
    _count?: TenantCountAggregateInputType | true
    _min?: TenantMinAggregateInputType
    _max?: TenantMaxAggregateInputType
  }

  export type TenantGroupByOutputType = {
    id: string
    slug: string
    name: string
    dbName: string
    kind: string
    status: string
    planCode: string
    adminName: string
    adminEmail: string
    adminPhone: string | null
    town: string | null
    region: string | null
    trialStart: Date | null
    trialEnd: Date | null
    createdAt: Date
    updatedAt: Date
    _count: TenantCountAggregateOutputType | null
    _min: TenantMinAggregateOutputType | null
    _max: TenantMaxAggregateOutputType | null
  }

  type GetTenantGroupByPayload<T extends TenantGroupByArgs> = Prisma.PrismaPromise<
    Array<
      PickEnumerable<TenantGroupByOutputType, T['by']> &
        {
          [P in ((keyof T) & (keyof TenantGroupByOutputType))]: P extends '_count'
            ? T[P] extends boolean
              ? number
              : GetScalarType<T[P], TenantGroupByOutputType[P]>
            : GetScalarType<T[P], TenantGroupByOutputType[P]>
        }
      >
    >


  export type TenantSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    slug?: boolean
    name?: boolean
    dbName?: boolean
    kind?: boolean
    status?: boolean
    planCode?: boolean
    adminName?: boolean
    adminEmail?: boolean
    adminPhone?: boolean
    town?: boolean
    region?: boolean
    trialStart?: boolean
    trialEnd?: boolean
    createdAt?: boolean
    updatedAt?: boolean
    indexEntries?: boolean | Tenant$indexEntriesArgs<ExtArgs>
    invoices?: boolean | Tenant$invoicesArgs<ExtArgs>
    _count?: boolean | TenantCountOutputTypeDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["tenant"]>

  export type TenantSelectCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    slug?: boolean
    name?: boolean
    dbName?: boolean
    kind?: boolean
    status?: boolean
    planCode?: boolean
    adminName?: boolean
    adminEmail?: boolean
    adminPhone?: boolean
    town?: boolean
    region?: boolean
    trialStart?: boolean
    trialEnd?: boolean
    createdAt?: boolean
    updatedAt?: boolean
  }, ExtArgs["result"]["tenant"]>

  export type TenantSelectUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    slug?: boolean
    name?: boolean
    dbName?: boolean
    kind?: boolean
    status?: boolean
    planCode?: boolean
    adminName?: boolean
    adminEmail?: boolean
    adminPhone?: boolean
    town?: boolean
    region?: boolean
    trialStart?: boolean
    trialEnd?: boolean
    createdAt?: boolean
    updatedAt?: boolean
  }, ExtArgs["result"]["tenant"]>

  export type TenantSelectScalar = {
    id?: boolean
    slug?: boolean
    name?: boolean
    dbName?: boolean
    kind?: boolean
    status?: boolean
    planCode?: boolean
    adminName?: boolean
    adminEmail?: boolean
    adminPhone?: boolean
    town?: boolean
    region?: boolean
    trialStart?: boolean
    trialEnd?: boolean
    createdAt?: boolean
    updatedAt?: boolean
  }

  export type TenantOmit<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetOmit<"id" | "slug" | "name" | "dbName" | "kind" | "status" | "planCode" | "adminName" | "adminEmail" | "adminPhone" | "town" | "region" | "trialStart" | "trialEnd" | "createdAt" | "updatedAt", ExtArgs["result"]["tenant"]>
  export type TenantInclude<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    indexEntries?: boolean | Tenant$indexEntriesArgs<ExtArgs>
    invoices?: boolean | Tenant$invoicesArgs<ExtArgs>
    _count?: boolean | TenantCountOutputTypeDefaultArgs<ExtArgs>
  }
  export type TenantIncludeCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {}
  export type TenantIncludeUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {}

  export type $TenantPayload<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    name: "Tenant"
    objects: {
      indexEntries: Prisma.$UserIndexPayload<ExtArgs>[]
      invoices: Prisma.$TenantInvoicePayload<ExtArgs>[]
    }
    scalars: $Extensions.GetPayloadResult<{
      id: string
      slug: string
      name: string
      dbName: string
      kind: string
      status: string
      planCode: string
      adminName: string
      adminEmail: string
      adminPhone: string | null
      town: string | null
      region: string | null
      trialStart: Date | null
      trialEnd: Date | null
      createdAt: Date
      updatedAt: Date
    }, ExtArgs["result"]["tenant"]>
    composites: {}
  }

  type TenantGetPayload<S extends boolean | null | undefined | TenantDefaultArgs> = $Result.GetResult<Prisma.$TenantPayload, S>

  type TenantCountArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> =
    Omit<TenantFindManyArgs, 'select' | 'include' | 'distinct' | 'omit'> & {
      select?: TenantCountAggregateInputType | true
    }

  export interface TenantDelegate<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> {
    [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['model']['Tenant'], meta: { name: 'Tenant' } }
    /**
     * Find zero or one Tenant that matches the filter.
     * @param {TenantFindUniqueArgs} args - Arguments to find a Tenant
     * @example
     * // Get one Tenant
     * const tenant = await prisma.tenant.findUnique({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUnique<T extends TenantFindUniqueArgs>(args: SelectSubset<T, TenantFindUniqueArgs<ExtArgs>>): Prisma__TenantClient<$Result.GetResult<Prisma.$TenantPayload<ExtArgs>, T, "findUnique", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find one Tenant that matches the filter or throw an error with `error.code='P2025'`
     * if no matches were found.
     * @param {TenantFindUniqueOrThrowArgs} args - Arguments to find a Tenant
     * @example
     * // Get one Tenant
     * const tenant = await prisma.tenant.findUniqueOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUniqueOrThrow<T extends TenantFindUniqueOrThrowArgs>(args: SelectSubset<T, TenantFindUniqueOrThrowArgs<ExtArgs>>): Prisma__TenantClient<$Result.GetResult<Prisma.$TenantPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first Tenant that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TenantFindFirstArgs} args - Arguments to find a Tenant
     * @example
     * // Get one Tenant
     * const tenant = await prisma.tenant.findFirst({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirst<T extends TenantFindFirstArgs>(args?: SelectSubset<T, TenantFindFirstArgs<ExtArgs>>): Prisma__TenantClient<$Result.GetResult<Prisma.$TenantPayload<ExtArgs>, T, "findFirst", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first Tenant that matches the filter or
     * throw `PrismaKnownClientError` with `P2025` code if no matches were found.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TenantFindFirstOrThrowArgs} args - Arguments to find a Tenant
     * @example
     * // Get one Tenant
     * const tenant = await prisma.tenant.findFirstOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirstOrThrow<T extends TenantFindFirstOrThrowArgs>(args?: SelectSubset<T, TenantFindFirstOrThrowArgs<ExtArgs>>): Prisma__TenantClient<$Result.GetResult<Prisma.$TenantPayload<ExtArgs>, T, "findFirstOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find zero or more Tenants that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TenantFindManyArgs} args - Arguments to filter and select certain fields only.
     * @example
     * // Get all Tenants
     * const tenants = await prisma.tenant.findMany()
     * 
     * // Get first 10 Tenants
     * const tenants = await prisma.tenant.findMany({ take: 10 })
     * 
     * // Only select the `id`
     * const tenantWithIdOnly = await prisma.tenant.findMany({ select: { id: true } })
     * 
     */
    findMany<T extends TenantFindManyArgs>(args?: SelectSubset<T, TenantFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$TenantPayload<ExtArgs>, T, "findMany", GlobalOmitOptions>>

    /**
     * Create a Tenant.
     * @param {TenantCreateArgs} args - Arguments to create a Tenant.
     * @example
     * // Create one Tenant
     * const Tenant = await prisma.tenant.create({
     *   data: {
     *     // ... data to create a Tenant
     *   }
     * })
     * 
     */
    create<T extends TenantCreateArgs>(args: SelectSubset<T, TenantCreateArgs<ExtArgs>>): Prisma__TenantClient<$Result.GetResult<Prisma.$TenantPayload<ExtArgs>, T, "create", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Create many Tenants.
     * @param {TenantCreateManyArgs} args - Arguments to create many Tenants.
     * @example
     * // Create many Tenants
     * const tenant = await prisma.tenant.createMany({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     *     
     */
    createMany<T extends TenantCreateManyArgs>(args?: SelectSubset<T, TenantCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create many Tenants and returns the data saved in the database.
     * @param {TenantCreateManyAndReturnArgs} args - Arguments to create many Tenants.
     * @example
     * // Create many Tenants
     * const tenant = await prisma.tenant.createManyAndReturn({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Create many Tenants and only return the `id`
     * const tenantWithIdOnly = await prisma.tenant.createManyAndReturn({
     *   select: { id: true },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    createManyAndReturn<T extends TenantCreateManyAndReturnArgs>(args?: SelectSubset<T, TenantCreateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$TenantPayload<ExtArgs>, T, "createManyAndReturn", GlobalOmitOptions>>

    /**
     * Delete a Tenant.
     * @param {TenantDeleteArgs} args - Arguments to delete one Tenant.
     * @example
     * // Delete one Tenant
     * const Tenant = await prisma.tenant.delete({
     *   where: {
     *     // ... filter to delete one Tenant
     *   }
     * })
     * 
     */
    delete<T extends TenantDeleteArgs>(args: SelectSubset<T, TenantDeleteArgs<ExtArgs>>): Prisma__TenantClient<$Result.GetResult<Prisma.$TenantPayload<ExtArgs>, T, "delete", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Update one Tenant.
     * @param {TenantUpdateArgs} args - Arguments to update one Tenant.
     * @example
     * // Update one Tenant
     * const tenant = await prisma.tenant.update({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    update<T extends TenantUpdateArgs>(args: SelectSubset<T, TenantUpdateArgs<ExtArgs>>): Prisma__TenantClient<$Result.GetResult<Prisma.$TenantPayload<ExtArgs>, T, "update", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Delete zero or more Tenants.
     * @param {TenantDeleteManyArgs} args - Arguments to filter Tenants to delete.
     * @example
     * // Delete a few Tenants
     * const { count } = await prisma.tenant.deleteMany({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     * 
     */
    deleteMany<T extends TenantDeleteManyArgs>(args?: SelectSubset<T, TenantDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more Tenants.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TenantUpdateManyArgs} args - Arguments to update one or more rows.
     * @example
     * // Update many Tenants
     * const tenant = await prisma.tenant.updateMany({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    updateMany<T extends TenantUpdateManyArgs>(args: SelectSubset<T, TenantUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more Tenants and returns the data updated in the database.
     * @param {TenantUpdateManyAndReturnArgs} args - Arguments to update many Tenants.
     * @example
     * // Update many Tenants
     * const tenant = await prisma.tenant.updateManyAndReturn({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Update zero or more Tenants and only return the `id`
     * const tenantWithIdOnly = await prisma.tenant.updateManyAndReturn({
     *   select: { id: true },
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    updateManyAndReturn<T extends TenantUpdateManyAndReturnArgs>(args: SelectSubset<T, TenantUpdateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$TenantPayload<ExtArgs>, T, "updateManyAndReturn", GlobalOmitOptions>>

    /**
     * Create or update one Tenant.
     * @param {TenantUpsertArgs} args - Arguments to update or create a Tenant.
     * @example
     * // Update or create a Tenant
     * const tenant = await prisma.tenant.upsert({
     *   create: {
     *     // ... data to create a Tenant
     *   },
     *   update: {
     *     // ... in case it already exists, update
     *   },
     *   where: {
     *     // ... the filter for the Tenant we want to update
     *   }
     * })
     */
    upsert<T extends TenantUpsertArgs>(args: SelectSubset<T, TenantUpsertArgs<ExtArgs>>): Prisma__TenantClient<$Result.GetResult<Prisma.$TenantPayload<ExtArgs>, T, "upsert", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>


    /**
     * Count the number of Tenants.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TenantCountArgs} args - Arguments to filter Tenants to count.
     * @example
     * // Count the number of Tenants
     * const count = await prisma.tenant.count({
     *   where: {
     *     // ... the filter for the Tenants we want to count
     *   }
     * })
    **/
    count<T extends TenantCountArgs>(
      args?: Subset<T, TenantCountArgs>,
    ): Prisma.PrismaPromise<
      T extends $Utils.Record<'select', any>
        ? T['select'] extends true
          ? number
          : GetScalarType<T['select'], TenantCountAggregateOutputType>
        : number
    >

    /**
     * Allows you to perform aggregations operations on a Tenant.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TenantAggregateArgs} args - Select which aggregations you would like to apply and on what fields.
     * @example
     * // Ordered by age ascending
     * // Where email contains prisma.io
     * // Limited to the 10 users
     * const aggregations = await prisma.user.aggregate({
     *   _avg: {
     *     age: true,
     *   },
     *   where: {
     *     email: {
     *       contains: "prisma.io",
     *     },
     *   },
     *   orderBy: {
     *     age: "asc",
     *   },
     *   take: 10,
     * })
    **/
    aggregate<T extends TenantAggregateArgs>(args: Subset<T, TenantAggregateArgs>): Prisma.PrismaPromise<GetTenantAggregateType<T>>

    /**
     * Group by Tenant.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TenantGroupByArgs} args - Group by arguments.
     * @example
     * // Group by city, order by createdAt, get count
     * const result = await prisma.user.groupBy({
     *   by: ['city', 'createdAt'],
     *   orderBy: {
     *     createdAt: true
     *   },
     *   _count: {
     *     _all: true
     *   },
     * })
     * 
    **/
    groupBy<
      T extends TenantGroupByArgs,
      HasSelectOrTake extends Or<
        Extends<'skip', Keys<T>>,
        Extends<'take', Keys<T>>
      >,
      OrderByArg extends True extends HasSelectOrTake
        ? { orderBy: TenantGroupByArgs['orderBy'] }
        : { orderBy?: TenantGroupByArgs['orderBy'] },
      OrderFields extends ExcludeUnderscoreKeys<Keys<MaybeTupleToUnion<T['orderBy']>>>,
      ByFields extends MaybeTupleToUnion<T['by']>,
      ByValid extends Has<ByFields, OrderFields>,
      HavingFields extends GetHavingFields<T['having']>,
      HavingValid extends Has<ByFields, HavingFields>,
      ByEmpty extends T['by'] extends never[] ? True : False,
      InputErrors extends ByEmpty extends True
      ? `Error: "by" must not be empty.`
      : HavingValid extends False
      ? {
          [P in HavingFields]: P extends ByFields
            ? never
            : P extends string
            ? `Error: Field "${P}" used in "having" needs to be provided in "by".`
            : [
                Error,
                'Field ',
                P,
                ` in "having" needs to be provided in "by"`,
              ]
        }[HavingFields]
      : 'take' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "take", you also need to provide "orderBy"'
      : 'skip' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "skip", you also need to provide "orderBy"'
      : ByValid extends True
      ? {}
      : {
          [P in OrderFields]: P extends ByFields
            ? never
            : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
        }[OrderFields]
    >(args: SubsetIntersection<T, TenantGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetTenantGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>
  /**
   * Fields of the Tenant model
   */
  readonly fields: TenantFieldRefs;
  }

  /**
   * The delegate class that acts as a "Promise-like" for Tenant.
   * Why is this prefixed with `Prisma__`?
   * Because we want to prevent naming conflicts as mentioned in
   * https://github.com/prisma/prisma-client-js/issues/707
   */
  export interface Prisma__TenantClient<T, Null = never, ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise"
    indexEntries<T extends Tenant$indexEntriesArgs<ExtArgs> = {}>(args?: Subset<T, Tenant$indexEntriesArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$UserIndexPayload<ExtArgs>, T, "findMany", GlobalOmitOptions> | Null>
    invoices<T extends Tenant$invoicesArgs<ExtArgs> = {}>(args?: Subset<T, Tenant$invoicesArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$TenantInvoicePayload<ExtArgs>, T, "findMany", GlobalOmitOptions> | Null>
    /**
     * Attaches callbacks for the resolution and/or rejection of the Promise.
     * @param onfulfilled The callback to execute when the Promise is resolved.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of which ever callback is executed.
     */
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): $Utils.JsPromise<TResult1 | TResult2>
    /**
     * Attaches a callback for only the rejection of the Promise.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of the callback.
     */
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): $Utils.JsPromise<T | TResult>
    /**
     * Attaches a callback that is invoked when the Promise is settled (fulfilled or rejected). The
     * resolved value cannot be modified from the callback.
     * @param onfinally The callback to execute when the Promise is settled (fulfilled or rejected).
     * @returns A Promise for the completion of the callback.
     */
    finally(onfinally?: (() => void) | undefined | null): $Utils.JsPromise<T>
  }




  /**
   * Fields of the Tenant model
   */
  interface TenantFieldRefs {
    readonly id: FieldRef<"Tenant", 'String'>
    readonly slug: FieldRef<"Tenant", 'String'>
    readonly name: FieldRef<"Tenant", 'String'>
    readonly dbName: FieldRef<"Tenant", 'String'>
    readonly kind: FieldRef<"Tenant", 'String'>
    readonly status: FieldRef<"Tenant", 'String'>
    readonly planCode: FieldRef<"Tenant", 'String'>
    readonly adminName: FieldRef<"Tenant", 'String'>
    readonly adminEmail: FieldRef<"Tenant", 'String'>
    readonly adminPhone: FieldRef<"Tenant", 'String'>
    readonly town: FieldRef<"Tenant", 'String'>
    readonly region: FieldRef<"Tenant", 'String'>
    readonly trialStart: FieldRef<"Tenant", 'DateTime'>
    readonly trialEnd: FieldRef<"Tenant", 'DateTime'>
    readonly createdAt: FieldRef<"Tenant", 'DateTime'>
    readonly updatedAt: FieldRef<"Tenant", 'DateTime'>
  }
    

  // Custom InputTypes
  /**
   * Tenant findUnique
   */
  export type TenantFindUniqueArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Tenant
     */
    select?: TenantSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Tenant
     */
    omit?: TenantOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantInclude<ExtArgs> | null
    /**
     * Filter, which Tenant to fetch.
     */
    where: TenantWhereUniqueInput
  }

  /**
   * Tenant findUniqueOrThrow
   */
  export type TenantFindUniqueOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Tenant
     */
    select?: TenantSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Tenant
     */
    omit?: TenantOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantInclude<ExtArgs> | null
    /**
     * Filter, which Tenant to fetch.
     */
    where: TenantWhereUniqueInput
  }

  /**
   * Tenant findFirst
   */
  export type TenantFindFirstArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Tenant
     */
    select?: TenantSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Tenant
     */
    omit?: TenantOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantInclude<ExtArgs> | null
    /**
     * Filter, which Tenant to fetch.
     */
    where?: TenantWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Tenants to fetch.
     */
    orderBy?: TenantOrderByWithRelationInput | TenantOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for Tenants.
     */
    cursor?: TenantWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Tenants from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Tenants.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of Tenants.
     */
    distinct?: TenantScalarFieldEnum | TenantScalarFieldEnum[]
  }

  /**
   * Tenant findFirstOrThrow
   */
  export type TenantFindFirstOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Tenant
     */
    select?: TenantSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Tenant
     */
    omit?: TenantOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantInclude<ExtArgs> | null
    /**
     * Filter, which Tenant to fetch.
     */
    where?: TenantWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Tenants to fetch.
     */
    orderBy?: TenantOrderByWithRelationInput | TenantOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for Tenants.
     */
    cursor?: TenantWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Tenants from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Tenants.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of Tenants.
     */
    distinct?: TenantScalarFieldEnum | TenantScalarFieldEnum[]
  }

  /**
   * Tenant findMany
   */
  export type TenantFindManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Tenant
     */
    select?: TenantSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Tenant
     */
    omit?: TenantOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantInclude<ExtArgs> | null
    /**
     * Filter, which Tenants to fetch.
     */
    where?: TenantWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Tenants to fetch.
     */
    orderBy?: TenantOrderByWithRelationInput | TenantOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for listing Tenants.
     */
    cursor?: TenantWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Tenants from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Tenants.
     */
    skip?: number
    distinct?: TenantScalarFieldEnum | TenantScalarFieldEnum[]
  }

  /**
   * Tenant create
   */
  export type TenantCreateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Tenant
     */
    select?: TenantSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Tenant
     */
    omit?: TenantOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantInclude<ExtArgs> | null
    /**
     * The data needed to create a Tenant.
     */
    data: XOR<TenantCreateInput, TenantUncheckedCreateInput>
  }

  /**
   * Tenant createMany
   */
  export type TenantCreateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to create many Tenants.
     */
    data: TenantCreateManyInput | TenantCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * Tenant createManyAndReturn
   */
  export type TenantCreateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Tenant
     */
    select?: TenantSelectCreateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the Tenant
     */
    omit?: TenantOmit<ExtArgs> | null
    /**
     * The data used to create many Tenants.
     */
    data: TenantCreateManyInput | TenantCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * Tenant update
   */
  export type TenantUpdateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Tenant
     */
    select?: TenantSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Tenant
     */
    omit?: TenantOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantInclude<ExtArgs> | null
    /**
     * The data needed to update a Tenant.
     */
    data: XOR<TenantUpdateInput, TenantUncheckedUpdateInput>
    /**
     * Choose, which Tenant to update.
     */
    where: TenantWhereUniqueInput
  }

  /**
   * Tenant updateMany
   */
  export type TenantUpdateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to update Tenants.
     */
    data: XOR<TenantUpdateManyMutationInput, TenantUncheckedUpdateManyInput>
    /**
     * Filter which Tenants to update
     */
    where?: TenantWhereInput
    /**
     * Limit how many Tenants to update.
     */
    limit?: number
  }

  /**
   * Tenant updateManyAndReturn
   */
  export type TenantUpdateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Tenant
     */
    select?: TenantSelectUpdateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the Tenant
     */
    omit?: TenantOmit<ExtArgs> | null
    /**
     * The data used to update Tenants.
     */
    data: XOR<TenantUpdateManyMutationInput, TenantUncheckedUpdateManyInput>
    /**
     * Filter which Tenants to update
     */
    where?: TenantWhereInput
    /**
     * Limit how many Tenants to update.
     */
    limit?: number
  }

  /**
   * Tenant upsert
   */
  export type TenantUpsertArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Tenant
     */
    select?: TenantSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Tenant
     */
    omit?: TenantOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantInclude<ExtArgs> | null
    /**
     * The filter to search for the Tenant to update in case it exists.
     */
    where: TenantWhereUniqueInput
    /**
     * In case the Tenant found by the `where` argument doesn't exist, create a new Tenant with this data.
     */
    create: XOR<TenantCreateInput, TenantUncheckedCreateInput>
    /**
     * In case the Tenant was found with the provided `where` argument, update it with this data.
     */
    update: XOR<TenantUpdateInput, TenantUncheckedUpdateInput>
  }

  /**
   * Tenant delete
   */
  export type TenantDeleteArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Tenant
     */
    select?: TenantSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Tenant
     */
    omit?: TenantOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantInclude<ExtArgs> | null
    /**
     * Filter which Tenant to delete.
     */
    where: TenantWhereUniqueInput
  }

  /**
   * Tenant deleteMany
   */
  export type TenantDeleteManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which Tenants to delete
     */
    where?: TenantWhereInput
    /**
     * Limit how many Tenants to delete.
     */
    limit?: number
  }

  /**
   * Tenant.indexEntries
   */
  export type Tenant$indexEntriesArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the UserIndex
     */
    select?: UserIndexSelect<ExtArgs> | null
    /**
     * Omit specific fields from the UserIndex
     */
    omit?: UserIndexOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserIndexInclude<ExtArgs> | null
    where?: UserIndexWhereInput
    orderBy?: UserIndexOrderByWithRelationInput | UserIndexOrderByWithRelationInput[]
    cursor?: UserIndexWhereUniqueInput
    take?: number
    skip?: number
    distinct?: UserIndexScalarFieldEnum | UserIndexScalarFieldEnum[]
  }

  /**
   * Tenant.invoices
   */
  export type Tenant$invoicesArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TenantInvoice
     */
    select?: TenantInvoiceSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TenantInvoice
     */
    omit?: TenantInvoiceOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantInvoiceInclude<ExtArgs> | null
    where?: TenantInvoiceWhereInput
    orderBy?: TenantInvoiceOrderByWithRelationInput | TenantInvoiceOrderByWithRelationInput[]
    cursor?: TenantInvoiceWhereUniqueInput
    take?: number
    skip?: number
    distinct?: TenantInvoiceScalarFieldEnum | TenantInvoiceScalarFieldEnum[]
  }

  /**
   * Tenant without action
   */
  export type TenantDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Tenant
     */
    select?: TenantSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Tenant
     */
    omit?: TenantOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantInclude<ExtArgs> | null
  }


  /**
   * Model TenantInvoice
   */

  export type AggregateTenantInvoice = {
    _count: TenantInvoiceCountAggregateOutputType | null
    _avg: TenantInvoiceAvgAggregateOutputType | null
    _sum: TenantInvoiceSumAggregateOutputType | null
    _min: TenantInvoiceMinAggregateOutputType | null
    _max: TenantInvoiceMaxAggregateOutputType | null
  }

  export type TenantInvoiceAvgAggregateOutputType = {
    studentCount: number | null
    amountCents: number | null
  }

  export type TenantInvoiceSumAggregateOutputType = {
    studentCount: number | null
    amountCents: number | null
  }

  export type TenantInvoiceMinAggregateOutputType = {
    id: string | null
    number: string | null
    tenantId: string | null
    planCode: string | null
    termLabel: string | null
    studentCount: number | null
    amountCents: number | null
    status: string | null
    dueAt: Date | null
    paidAt: Date | null
    note: string | null
    createdAt: Date | null
  }

  export type TenantInvoiceMaxAggregateOutputType = {
    id: string | null
    number: string | null
    tenantId: string | null
    planCode: string | null
    termLabel: string | null
    studentCount: number | null
    amountCents: number | null
    status: string | null
    dueAt: Date | null
    paidAt: Date | null
    note: string | null
    createdAt: Date | null
  }

  export type TenantInvoiceCountAggregateOutputType = {
    id: number
    number: number
    tenantId: number
    planCode: number
    termLabel: number
    studentCount: number
    amountCents: number
    status: number
    dueAt: number
    paidAt: number
    note: number
    createdAt: number
    _all: number
  }


  export type TenantInvoiceAvgAggregateInputType = {
    studentCount?: true
    amountCents?: true
  }

  export type TenantInvoiceSumAggregateInputType = {
    studentCount?: true
    amountCents?: true
  }

  export type TenantInvoiceMinAggregateInputType = {
    id?: true
    number?: true
    tenantId?: true
    planCode?: true
    termLabel?: true
    studentCount?: true
    amountCents?: true
    status?: true
    dueAt?: true
    paidAt?: true
    note?: true
    createdAt?: true
  }

  export type TenantInvoiceMaxAggregateInputType = {
    id?: true
    number?: true
    tenantId?: true
    planCode?: true
    termLabel?: true
    studentCount?: true
    amountCents?: true
    status?: true
    dueAt?: true
    paidAt?: true
    note?: true
    createdAt?: true
  }

  export type TenantInvoiceCountAggregateInputType = {
    id?: true
    number?: true
    tenantId?: true
    planCode?: true
    termLabel?: true
    studentCount?: true
    amountCents?: true
    status?: true
    dueAt?: true
    paidAt?: true
    note?: true
    createdAt?: true
    _all?: true
  }

  export type TenantInvoiceAggregateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which TenantInvoice to aggregate.
     */
    where?: TenantInvoiceWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of TenantInvoices to fetch.
     */
    orderBy?: TenantInvoiceOrderByWithRelationInput | TenantInvoiceOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the start position
     */
    cursor?: TenantInvoiceWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` TenantInvoices from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` TenantInvoices.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Count returned TenantInvoices
    **/
    _count?: true | TenantInvoiceCountAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to average
    **/
    _avg?: TenantInvoiceAvgAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to sum
    **/
    _sum?: TenantInvoiceSumAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the minimum value
    **/
    _min?: TenantInvoiceMinAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the maximum value
    **/
    _max?: TenantInvoiceMaxAggregateInputType
  }

  export type GetTenantInvoiceAggregateType<T extends TenantInvoiceAggregateArgs> = {
        [P in keyof T & keyof AggregateTenantInvoice]: P extends '_count' | 'count'
      ? T[P] extends true
        ? number
        : GetScalarType<T[P], AggregateTenantInvoice[P]>
      : GetScalarType<T[P], AggregateTenantInvoice[P]>
  }




  export type TenantInvoiceGroupByArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: TenantInvoiceWhereInput
    orderBy?: TenantInvoiceOrderByWithAggregationInput | TenantInvoiceOrderByWithAggregationInput[]
    by: TenantInvoiceScalarFieldEnum[] | TenantInvoiceScalarFieldEnum
    having?: TenantInvoiceScalarWhereWithAggregatesInput
    take?: number
    skip?: number
    _count?: TenantInvoiceCountAggregateInputType | true
    _avg?: TenantInvoiceAvgAggregateInputType
    _sum?: TenantInvoiceSumAggregateInputType
    _min?: TenantInvoiceMinAggregateInputType
    _max?: TenantInvoiceMaxAggregateInputType
  }

  export type TenantInvoiceGroupByOutputType = {
    id: string
    number: string
    tenantId: string
    planCode: string
    termLabel: string
    studentCount: number
    amountCents: number
    status: string
    dueAt: Date | null
    paidAt: Date | null
    note: string | null
    createdAt: Date
    _count: TenantInvoiceCountAggregateOutputType | null
    _avg: TenantInvoiceAvgAggregateOutputType | null
    _sum: TenantInvoiceSumAggregateOutputType | null
    _min: TenantInvoiceMinAggregateOutputType | null
    _max: TenantInvoiceMaxAggregateOutputType | null
  }

  type GetTenantInvoiceGroupByPayload<T extends TenantInvoiceGroupByArgs> = Prisma.PrismaPromise<
    Array<
      PickEnumerable<TenantInvoiceGroupByOutputType, T['by']> &
        {
          [P in ((keyof T) & (keyof TenantInvoiceGroupByOutputType))]: P extends '_count'
            ? T[P] extends boolean
              ? number
              : GetScalarType<T[P], TenantInvoiceGroupByOutputType[P]>
            : GetScalarType<T[P], TenantInvoiceGroupByOutputType[P]>
        }
      >
    >


  export type TenantInvoiceSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    number?: boolean
    tenantId?: boolean
    planCode?: boolean
    termLabel?: boolean
    studentCount?: boolean
    amountCents?: boolean
    status?: boolean
    dueAt?: boolean
    paidAt?: boolean
    note?: boolean
    createdAt?: boolean
    tenant?: boolean | TenantDefaultArgs<ExtArgs>
    payments?: boolean | TenantInvoice$paymentsArgs<ExtArgs>
    _count?: boolean | TenantInvoiceCountOutputTypeDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["tenantInvoice"]>

  export type TenantInvoiceSelectCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    number?: boolean
    tenantId?: boolean
    planCode?: boolean
    termLabel?: boolean
    studentCount?: boolean
    amountCents?: boolean
    status?: boolean
    dueAt?: boolean
    paidAt?: boolean
    note?: boolean
    createdAt?: boolean
    tenant?: boolean | TenantDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["tenantInvoice"]>

  export type TenantInvoiceSelectUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    number?: boolean
    tenantId?: boolean
    planCode?: boolean
    termLabel?: boolean
    studentCount?: boolean
    amountCents?: boolean
    status?: boolean
    dueAt?: boolean
    paidAt?: boolean
    note?: boolean
    createdAt?: boolean
    tenant?: boolean | TenantDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["tenantInvoice"]>

  export type TenantInvoiceSelectScalar = {
    id?: boolean
    number?: boolean
    tenantId?: boolean
    planCode?: boolean
    termLabel?: boolean
    studentCount?: boolean
    amountCents?: boolean
    status?: boolean
    dueAt?: boolean
    paidAt?: boolean
    note?: boolean
    createdAt?: boolean
  }

  export type TenantInvoiceOmit<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetOmit<"id" | "number" | "tenantId" | "planCode" | "termLabel" | "studentCount" | "amountCents" | "status" | "dueAt" | "paidAt" | "note" | "createdAt", ExtArgs["result"]["tenantInvoice"]>
  export type TenantInvoiceInclude<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    tenant?: boolean | TenantDefaultArgs<ExtArgs>
    payments?: boolean | TenantInvoice$paymentsArgs<ExtArgs>
    _count?: boolean | TenantInvoiceCountOutputTypeDefaultArgs<ExtArgs>
  }
  export type TenantInvoiceIncludeCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    tenant?: boolean | TenantDefaultArgs<ExtArgs>
  }
  export type TenantInvoiceIncludeUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    tenant?: boolean | TenantDefaultArgs<ExtArgs>
  }

  export type $TenantInvoicePayload<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    name: "TenantInvoice"
    objects: {
      tenant: Prisma.$TenantPayload<ExtArgs>
      payments: Prisma.$TenantPaymentPayload<ExtArgs>[]
    }
    scalars: $Extensions.GetPayloadResult<{
      id: string
      number: string
      tenantId: string
      planCode: string
      termLabel: string
      studentCount: number
      amountCents: number
      status: string
      dueAt: Date | null
      paidAt: Date | null
      note: string | null
      createdAt: Date
    }, ExtArgs["result"]["tenantInvoice"]>
    composites: {}
  }

  type TenantInvoiceGetPayload<S extends boolean | null | undefined | TenantInvoiceDefaultArgs> = $Result.GetResult<Prisma.$TenantInvoicePayload, S>

  type TenantInvoiceCountArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> =
    Omit<TenantInvoiceFindManyArgs, 'select' | 'include' | 'distinct' | 'omit'> & {
      select?: TenantInvoiceCountAggregateInputType | true
    }

  export interface TenantInvoiceDelegate<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> {
    [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['model']['TenantInvoice'], meta: { name: 'TenantInvoice' } }
    /**
     * Find zero or one TenantInvoice that matches the filter.
     * @param {TenantInvoiceFindUniqueArgs} args - Arguments to find a TenantInvoice
     * @example
     * // Get one TenantInvoice
     * const tenantInvoice = await prisma.tenantInvoice.findUnique({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUnique<T extends TenantInvoiceFindUniqueArgs>(args: SelectSubset<T, TenantInvoiceFindUniqueArgs<ExtArgs>>): Prisma__TenantInvoiceClient<$Result.GetResult<Prisma.$TenantInvoicePayload<ExtArgs>, T, "findUnique", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find one TenantInvoice that matches the filter or throw an error with `error.code='P2025'`
     * if no matches were found.
     * @param {TenantInvoiceFindUniqueOrThrowArgs} args - Arguments to find a TenantInvoice
     * @example
     * // Get one TenantInvoice
     * const tenantInvoice = await prisma.tenantInvoice.findUniqueOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUniqueOrThrow<T extends TenantInvoiceFindUniqueOrThrowArgs>(args: SelectSubset<T, TenantInvoiceFindUniqueOrThrowArgs<ExtArgs>>): Prisma__TenantInvoiceClient<$Result.GetResult<Prisma.$TenantInvoicePayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first TenantInvoice that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TenantInvoiceFindFirstArgs} args - Arguments to find a TenantInvoice
     * @example
     * // Get one TenantInvoice
     * const tenantInvoice = await prisma.tenantInvoice.findFirst({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirst<T extends TenantInvoiceFindFirstArgs>(args?: SelectSubset<T, TenantInvoiceFindFirstArgs<ExtArgs>>): Prisma__TenantInvoiceClient<$Result.GetResult<Prisma.$TenantInvoicePayload<ExtArgs>, T, "findFirst", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first TenantInvoice that matches the filter or
     * throw `PrismaKnownClientError` with `P2025` code if no matches were found.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TenantInvoiceFindFirstOrThrowArgs} args - Arguments to find a TenantInvoice
     * @example
     * // Get one TenantInvoice
     * const tenantInvoice = await prisma.tenantInvoice.findFirstOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirstOrThrow<T extends TenantInvoiceFindFirstOrThrowArgs>(args?: SelectSubset<T, TenantInvoiceFindFirstOrThrowArgs<ExtArgs>>): Prisma__TenantInvoiceClient<$Result.GetResult<Prisma.$TenantInvoicePayload<ExtArgs>, T, "findFirstOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find zero or more TenantInvoices that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TenantInvoiceFindManyArgs} args - Arguments to filter and select certain fields only.
     * @example
     * // Get all TenantInvoices
     * const tenantInvoices = await prisma.tenantInvoice.findMany()
     * 
     * // Get first 10 TenantInvoices
     * const tenantInvoices = await prisma.tenantInvoice.findMany({ take: 10 })
     * 
     * // Only select the `id`
     * const tenantInvoiceWithIdOnly = await prisma.tenantInvoice.findMany({ select: { id: true } })
     * 
     */
    findMany<T extends TenantInvoiceFindManyArgs>(args?: SelectSubset<T, TenantInvoiceFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$TenantInvoicePayload<ExtArgs>, T, "findMany", GlobalOmitOptions>>

    /**
     * Create a TenantInvoice.
     * @param {TenantInvoiceCreateArgs} args - Arguments to create a TenantInvoice.
     * @example
     * // Create one TenantInvoice
     * const TenantInvoice = await prisma.tenantInvoice.create({
     *   data: {
     *     // ... data to create a TenantInvoice
     *   }
     * })
     * 
     */
    create<T extends TenantInvoiceCreateArgs>(args: SelectSubset<T, TenantInvoiceCreateArgs<ExtArgs>>): Prisma__TenantInvoiceClient<$Result.GetResult<Prisma.$TenantInvoicePayload<ExtArgs>, T, "create", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Create many TenantInvoices.
     * @param {TenantInvoiceCreateManyArgs} args - Arguments to create many TenantInvoices.
     * @example
     * // Create many TenantInvoices
     * const tenantInvoice = await prisma.tenantInvoice.createMany({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     *     
     */
    createMany<T extends TenantInvoiceCreateManyArgs>(args?: SelectSubset<T, TenantInvoiceCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create many TenantInvoices and returns the data saved in the database.
     * @param {TenantInvoiceCreateManyAndReturnArgs} args - Arguments to create many TenantInvoices.
     * @example
     * // Create many TenantInvoices
     * const tenantInvoice = await prisma.tenantInvoice.createManyAndReturn({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Create many TenantInvoices and only return the `id`
     * const tenantInvoiceWithIdOnly = await prisma.tenantInvoice.createManyAndReturn({
     *   select: { id: true },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    createManyAndReturn<T extends TenantInvoiceCreateManyAndReturnArgs>(args?: SelectSubset<T, TenantInvoiceCreateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$TenantInvoicePayload<ExtArgs>, T, "createManyAndReturn", GlobalOmitOptions>>

    /**
     * Delete a TenantInvoice.
     * @param {TenantInvoiceDeleteArgs} args - Arguments to delete one TenantInvoice.
     * @example
     * // Delete one TenantInvoice
     * const TenantInvoice = await prisma.tenantInvoice.delete({
     *   where: {
     *     // ... filter to delete one TenantInvoice
     *   }
     * })
     * 
     */
    delete<T extends TenantInvoiceDeleteArgs>(args: SelectSubset<T, TenantInvoiceDeleteArgs<ExtArgs>>): Prisma__TenantInvoiceClient<$Result.GetResult<Prisma.$TenantInvoicePayload<ExtArgs>, T, "delete", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Update one TenantInvoice.
     * @param {TenantInvoiceUpdateArgs} args - Arguments to update one TenantInvoice.
     * @example
     * // Update one TenantInvoice
     * const tenantInvoice = await prisma.tenantInvoice.update({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    update<T extends TenantInvoiceUpdateArgs>(args: SelectSubset<T, TenantInvoiceUpdateArgs<ExtArgs>>): Prisma__TenantInvoiceClient<$Result.GetResult<Prisma.$TenantInvoicePayload<ExtArgs>, T, "update", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Delete zero or more TenantInvoices.
     * @param {TenantInvoiceDeleteManyArgs} args - Arguments to filter TenantInvoices to delete.
     * @example
     * // Delete a few TenantInvoices
     * const { count } = await prisma.tenantInvoice.deleteMany({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     * 
     */
    deleteMany<T extends TenantInvoiceDeleteManyArgs>(args?: SelectSubset<T, TenantInvoiceDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more TenantInvoices.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TenantInvoiceUpdateManyArgs} args - Arguments to update one or more rows.
     * @example
     * // Update many TenantInvoices
     * const tenantInvoice = await prisma.tenantInvoice.updateMany({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    updateMany<T extends TenantInvoiceUpdateManyArgs>(args: SelectSubset<T, TenantInvoiceUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more TenantInvoices and returns the data updated in the database.
     * @param {TenantInvoiceUpdateManyAndReturnArgs} args - Arguments to update many TenantInvoices.
     * @example
     * // Update many TenantInvoices
     * const tenantInvoice = await prisma.tenantInvoice.updateManyAndReturn({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Update zero or more TenantInvoices and only return the `id`
     * const tenantInvoiceWithIdOnly = await prisma.tenantInvoice.updateManyAndReturn({
     *   select: { id: true },
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    updateManyAndReturn<T extends TenantInvoiceUpdateManyAndReturnArgs>(args: SelectSubset<T, TenantInvoiceUpdateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$TenantInvoicePayload<ExtArgs>, T, "updateManyAndReturn", GlobalOmitOptions>>

    /**
     * Create or update one TenantInvoice.
     * @param {TenantInvoiceUpsertArgs} args - Arguments to update or create a TenantInvoice.
     * @example
     * // Update or create a TenantInvoice
     * const tenantInvoice = await prisma.tenantInvoice.upsert({
     *   create: {
     *     // ... data to create a TenantInvoice
     *   },
     *   update: {
     *     // ... in case it already exists, update
     *   },
     *   where: {
     *     // ... the filter for the TenantInvoice we want to update
     *   }
     * })
     */
    upsert<T extends TenantInvoiceUpsertArgs>(args: SelectSubset<T, TenantInvoiceUpsertArgs<ExtArgs>>): Prisma__TenantInvoiceClient<$Result.GetResult<Prisma.$TenantInvoicePayload<ExtArgs>, T, "upsert", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>


    /**
     * Count the number of TenantInvoices.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TenantInvoiceCountArgs} args - Arguments to filter TenantInvoices to count.
     * @example
     * // Count the number of TenantInvoices
     * const count = await prisma.tenantInvoice.count({
     *   where: {
     *     // ... the filter for the TenantInvoices we want to count
     *   }
     * })
    **/
    count<T extends TenantInvoiceCountArgs>(
      args?: Subset<T, TenantInvoiceCountArgs>,
    ): Prisma.PrismaPromise<
      T extends $Utils.Record<'select', any>
        ? T['select'] extends true
          ? number
          : GetScalarType<T['select'], TenantInvoiceCountAggregateOutputType>
        : number
    >

    /**
     * Allows you to perform aggregations operations on a TenantInvoice.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TenantInvoiceAggregateArgs} args - Select which aggregations you would like to apply and on what fields.
     * @example
     * // Ordered by age ascending
     * // Where email contains prisma.io
     * // Limited to the 10 users
     * const aggregations = await prisma.user.aggregate({
     *   _avg: {
     *     age: true,
     *   },
     *   where: {
     *     email: {
     *       contains: "prisma.io",
     *     },
     *   },
     *   orderBy: {
     *     age: "asc",
     *   },
     *   take: 10,
     * })
    **/
    aggregate<T extends TenantInvoiceAggregateArgs>(args: Subset<T, TenantInvoiceAggregateArgs>): Prisma.PrismaPromise<GetTenantInvoiceAggregateType<T>>

    /**
     * Group by TenantInvoice.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TenantInvoiceGroupByArgs} args - Group by arguments.
     * @example
     * // Group by city, order by createdAt, get count
     * const result = await prisma.user.groupBy({
     *   by: ['city', 'createdAt'],
     *   orderBy: {
     *     createdAt: true
     *   },
     *   _count: {
     *     _all: true
     *   },
     * })
     * 
    **/
    groupBy<
      T extends TenantInvoiceGroupByArgs,
      HasSelectOrTake extends Or<
        Extends<'skip', Keys<T>>,
        Extends<'take', Keys<T>>
      >,
      OrderByArg extends True extends HasSelectOrTake
        ? { orderBy: TenantInvoiceGroupByArgs['orderBy'] }
        : { orderBy?: TenantInvoiceGroupByArgs['orderBy'] },
      OrderFields extends ExcludeUnderscoreKeys<Keys<MaybeTupleToUnion<T['orderBy']>>>,
      ByFields extends MaybeTupleToUnion<T['by']>,
      ByValid extends Has<ByFields, OrderFields>,
      HavingFields extends GetHavingFields<T['having']>,
      HavingValid extends Has<ByFields, HavingFields>,
      ByEmpty extends T['by'] extends never[] ? True : False,
      InputErrors extends ByEmpty extends True
      ? `Error: "by" must not be empty.`
      : HavingValid extends False
      ? {
          [P in HavingFields]: P extends ByFields
            ? never
            : P extends string
            ? `Error: Field "${P}" used in "having" needs to be provided in "by".`
            : [
                Error,
                'Field ',
                P,
                ` in "having" needs to be provided in "by"`,
              ]
        }[HavingFields]
      : 'take' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "take", you also need to provide "orderBy"'
      : 'skip' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "skip", you also need to provide "orderBy"'
      : ByValid extends True
      ? {}
      : {
          [P in OrderFields]: P extends ByFields
            ? never
            : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
        }[OrderFields]
    >(args: SubsetIntersection<T, TenantInvoiceGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetTenantInvoiceGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>
  /**
   * Fields of the TenantInvoice model
   */
  readonly fields: TenantInvoiceFieldRefs;
  }

  /**
   * The delegate class that acts as a "Promise-like" for TenantInvoice.
   * Why is this prefixed with `Prisma__`?
   * Because we want to prevent naming conflicts as mentioned in
   * https://github.com/prisma/prisma-client-js/issues/707
   */
  export interface Prisma__TenantInvoiceClient<T, Null = never, ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise"
    tenant<T extends TenantDefaultArgs<ExtArgs> = {}>(args?: Subset<T, TenantDefaultArgs<ExtArgs>>): Prisma__TenantClient<$Result.GetResult<Prisma.$TenantPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | Null, Null, ExtArgs, GlobalOmitOptions>
    payments<T extends TenantInvoice$paymentsArgs<ExtArgs> = {}>(args?: Subset<T, TenantInvoice$paymentsArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$TenantPaymentPayload<ExtArgs>, T, "findMany", GlobalOmitOptions> | Null>
    /**
     * Attaches callbacks for the resolution and/or rejection of the Promise.
     * @param onfulfilled The callback to execute when the Promise is resolved.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of which ever callback is executed.
     */
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): $Utils.JsPromise<TResult1 | TResult2>
    /**
     * Attaches a callback for only the rejection of the Promise.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of the callback.
     */
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): $Utils.JsPromise<T | TResult>
    /**
     * Attaches a callback that is invoked when the Promise is settled (fulfilled or rejected). The
     * resolved value cannot be modified from the callback.
     * @param onfinally The callback to execute when the Promise is settled (fulfilled or rejected).
     * @returns A Promise for the completion of the callback.
     */
    finally(onfinally?: (() => void) | undefined | null): $Utils.JsPromise<T>
  }




  /**
   * Fields of the TenantInvoice model
   */
  interface TenantInvoiceFieldRefs {
    readonly id: FieldRef<"TenantInvoice", 'String'>
    readonly number: FieldRef<"TenantInvoice", 'String'>
    readonly tenantId: FieldRef<"TenantInvoice", 'String'>
    readonly planCode: FieldRef<"TenantInvoice", 'String'>
    readonly termLabel: FieldRef<"TenantInvoice", 'String'>
    readonly studentCount: FieldRef<"TenantInvoice", 'Int'>
    readonly amountCents: FieldRef<"TenantInvoice", 'Int'>
    readonly status: FieldRef<"TenantInvoice", 'String'>
    readonly dueAt: FieldRef<"TenantInvoice", 'DateTime'>
    readonly paidAt: FieldRef<"TenantInvoice", 'DateTime'>
    readonly note: FieldRef<"TenantInvoice", 'String'>
    readonly createdAt: FieldRef<"TenantInvoice", 'DateTime'>
  }
    

  // Custom InputTypes
  /**
   * TenantInvoice findUnique
   */
  export type TenantInvoiceFindUniqueArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TenantInvoice
     */
    select?: TenantInvoiceSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TenantInvoice
     */
    omit?: TenantInvoiceOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantInvoiceInclude<ExtArgs> | null
    /**
     * Filter, which TenantInvoice to fetch.
     */
    where: TenantInvoiceWhereUniqueInput
  }

  /**
   * TenantInvoice findUniqueOrThrow
   */
  export type TenantInvoiceFindUniqueOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TenantInvoice
     */
    select?: TenantInvoiceSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TenantInvoice
     */
    omit?: TenantInvoiceOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantInvoiceInclude<ExtArgs> | null
    /**
     * Filter, which TenantInvoice to fetch.
     */
    where: TenantInvoiceWhereUniqueInput
  }

  /**
   * TenantInvoice findFirst
   */
  export type TenantInvoiceFindFirstArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TenantInvoice
     */
    select?: TenantInvoiceSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TenantInvoice
     */
    omit?: TenantInvoiceOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantInvoiceInclude<ExtArgs> | null
    /**
     * Filter, which TenantInvoice to fetch.
     */
    where?: TenantInvoiceWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of TenantInvoices to fetch.
     */
    orderBy?: TenantInvoiceOrderByWithRelationInput | TenantInvoiceOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for TenantInvoices.
     */
    cursor?: TenantInvoiceWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` TenantInvoices from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` TenantInvoices.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of TenantInvoices.
     */
    distinct?: TenantInvoiceScalarFieldEnum | TenantInvoiceScalarFieldEnum[]
  }

  /**
   * TenantInvoice findFirstOrThrow
   */
  export type TenantInvoiceFindFirstOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TenantInvoice
     */
    select?: TenantInvoiceSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TenantInvoice
     */
    omit?: TenantInvoiceOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantInvoiceInclude<ExtArgs> | null
    /**
     * Filter, which TenantInvoice to fetch.
     */
    where?: TenantInvoiceWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of TenantInvoices to fetch.
     */
    orderBy?: TenantInvoiceOrderByWithRelationInput | TenantInvoiceOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for TenantInvoices.
     */
    cursor?: TenantInvoiceWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` TenantInvoices from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` TenantInvoices.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of TenantInvoices.
     */
    distinct?: TenantInvoiceScalarFieldEnum | TenantInvoiceScalarFieldEnum[]
  }

  /**
   * TenantInvoice findMany
   */
  export type TenantInvoiceFindManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TenantInvoice
     */
    select?: TenantInvoiceSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TenantInvoice
     */
    omit?: TenantInvoiceOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantInvoiceInclude<ExtArgs> | null
    /**
     * Filter, which TenantInvoices to fetch.
     */
    where?: TenantInvoiceWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of TenantInvoices to fetch.
     */
    orderBy?: TenantInvoiceOrderByWithRelationInput | TenantInvoiceOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for listing TenantInvoices.
     */
    cursor?: TenantInvoiceWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` TenantInvoices from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` TenantInvoices.
     */
    skip?: number
    distinct?: TenantInvoiceScalarFieldEnum | TenantInvoiceScalarFieldEnum[]
  }

  /**
   * TenantInvoice create
   */
  export type TenantInvoiceCreateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TenantInvoice
     */
    select?: TenantInvoiceSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TenantInvoice
     */
    omit?: TenantInvoiceOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantInvoiceInclude<ExtArgs> | null
    /**
     * The data needed to create a TenantInvoice.
     */
    data: XOR<TenantInvoiceCreateInput, TenantInvoiceUncheckedCreateInput>
  }

  /**
   * TenantInvoice createMany
   */
  export type TenantInvoiceCreateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to create many TenantInvoices.
     */
    data: TenantInvoiceCreateManyInput | TenantInvoiceCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * TenantInvoice createManyAndReturn
   */
  export type TenantInvoiceCreateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TenantInvoice
     */
    select?: TenantInvoiceSelectCreateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the TenantInvoice
     */
    omit?: TenantInvoiceOmit<ExtArgs> | null
    /**
     * The data used to create many TenantInvoices.
     */
    data: TenantInvoiceCreateManyInput | TenantInvoiceCreateManyInput[]
    skipDuplicates?: boolean
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantInvoiceIncludeCreateManyAndReturn<ExtArgs> | null
  }

  /**
   * TenantInvoice update
   */
  export type TenantInvoiceUpdateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TenantInvoice
     */
    select?: TenantInvoiceSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TenantInvoice
     */
    omit?: TenantInvoiceOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantInvoiceInclude<ExtArgs> | null
    /**
     * The data needed to update a TenantInvoice.
     */
    data: XOR<TenantInvoiceUpdateInput, TenantInvoiceUncheckedUpdateInput>
    /**
     * Choose, which TenantInvoice to update.
     */
    where: TenantInvoiceWhereUniqueInput
  }

  /**
   * TenantInvoice updateMany
   */
  export type TenantInvoiceUpdateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to update TenantInvoices.
     */
    data: XOR<TenantInvoiceUpdateManyMutationInput, TenantInvoiceUncheckedUpdateManyInput>
    /**
     * Filter which TenantInvoices to update
     */
    where?: TenantInvoiceWhereInput
    /**
     * Limit how many TenantInvoices to update.
     */
    limit?: number
  }

  /**
   * TenantInvoice updateManyAndReturn
   */
  export type TenantInvoiceUpdateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TenantInvoice
     */
    select?: TenantInvoiceSelectUpdateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the TenantInvoice
     */
    omit?: TenantInvoiceOmit<ExtArgs> | null
    /**
     * The data used to update TenantInvoices.
     */
    data: XOR<TenantInvoiceUpdateManyMutationInput, TenantInvoiceUncheckedUpdateManyInput>
    /**
     * Filter which TenantInvoices to update
     */
    where?: TenantInvoiceWhereInput
    /**
     * Limit how many TenantInvoices to update.
     */
    limit?: number
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantInvoiceIncludeUpdateManyAndReturn<ExtArgs> | null
  }

  /**
   * TenantInvoice upsert
   */
  export type TenantInvoiceUpsertArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TenantInvoice
     */
    select?: TenantInvoiceSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TenantInvoice
     */
    omit?: TenantInvoiceOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantInvoiceInclude<ExtArgs> | null
    /**
     * The filter to search for the TenantInvoice to update in case it exists.
     */
    where: TenantInvoiceWhereUniqueInput
    /**
     * In case the TenantInvoice found by the `where` argument doesn't exist, create a new TenantInvoice with this data.
     */
    create: XOR<TenantInvoiceCreateInput, TenantInvoiceUncheckedCreateInput>
    /**
     * In case the TenantInvoice was found with the provided `where` argument, update it with this data.
     */
    update: XOR<TenantInvoiceUpdateInput, TenantInvoiceUncheckedUpdateInput>
  }

  /**
   * TenantInvoice delete
   */
  export type TenantInvoiceDeleteArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TenantInvoice
     */
    select?: TenantInvoiceSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TenantInvoice
     */
    omit?: TenantInvoiceOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantInvoiceInclude<ExtArgs> | null
    /**
     * Filter which TenantInvoice to delete.
     */
    where: TenantInvoiceWhereUniqueInput
  }

  /**
   * TenantInvoice deleteMany
   */
  export type TenantInvoiceDeleteManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which TenantInvoices to delete
     */
    where?: TenantInvoiceWhereInput
    /**
     * Limit how many TenantInvoices to delete.
     */
    limit?: number
  }

  /**
   * TenantInvoice.payments
   */
  export type TenantInvoice$paymentsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TenantPayment
     */
    select?: TenantPaymentSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TenantPayment
     */
    omit?: TenantPaymentOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantPaymentInclude<ExtArgs> | null
    where?: TenantPaymentWhereInput
    orderBy?: TenantPaymentOrderByWithRelationInput | TenantPaymentOrderByWithRelationInput[]
    cursor?: TenantPaymentWhereUniqueInput
    take?: number
    skip?: number
    distinct?: TenantPaymentScalarFieldEnum | TenantPaymentScalarFieldEnum[]
  }

  /**
   * TenantInvoice without action
   */
  export type TenantInvoiceDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TenantInvoice
     */
    select?: TenantInvoiceSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TenantInvoice
     */
    omit?: TenantInvoiceOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantInvoiceInclude<ExtArgs> | null
  }


  /**
   * Model TenantPayment
   */

  export type AggregateTenantPayment = {
    _count: TenantPaymentCountAggregateOutputType | null
    _avg: TenantPaymentAvgAggregateOutputType | null
    _sum: TenantPaymentSumAggregateOutputType | null
    _min: TenantPaymentMinAggregateOutputType | null
    _max: TenantPaymentMaxAggregateOutputType | null
  }

  export type TenantPaymentAvgAggregateOutputType = {
    amountCents: number | null
  }

  export type TenantPaymentSumAggregateOutputType = {
    amountCents: number | null
  }

  export type TenantPaymentMinAggregateOutputType = {
    id: string | null
    invoiceId: string | null
    amountCents: number | null
    channel: string | null
    reference: string | null
    recordedBy: string | null
    recordedAt: Date | null
  }

  export type TenantPaymentMaxAggregateOutputType = {
    id: string | null
    invoiceId: string | null
    amountCents: number | null
    channel: string | null
    reference: string | null
    recordedBy: string | null
    recordedAt: Date | null
  }

  export type TenantPaymentCountAggregateOutputType = {
    id: number
    invoiceId: number
    amountCents: number
    channel: number
    reference: number
    recordedBy: number
    recordedAt: number
    _all: number
  }


  export type TenantPaymentAvgAggregateInputType = {
    amountCents?: true
  }

  export type TenantPaymentSumAggregateInputType = {
    amountCents?: true
  }

  export type TenantPaymentMinAggregateInputType = {
    id?: true
    invoiceId?: true
    amountCents?: true
    channel?: true
    reference?: true
    recordedBy?: true
    recordedAt?: true
  }

  export type TenantPaymentMaxAggregateInputType = {
    id?: true
    invoiceId?: true
    amountCents?: true
    channel?: true
    reference?: true
    recordedBy?: true
    recordedAt?: true
  }

  export type TenantPaymentCountAggregateInputType = {
    id?: true
    invoiceId?: true
    amountCents?: true
    channel?: true
    reference?: true
    recordedBy?: true
    recordedAt?: true
    _all?: true
  }

  export type TenantPaymentAggregateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which TenantPayment to aggregate.
     */
    where?: TenantPaymentWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of TenantPayments to fetch.
     */
    orderBy?: TenantPaymentOrderByWithRelationInput | TenantPaymentOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the start position
     */
    cursor?: TenantPaymentWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` TenantPayments from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` TenantPayments.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Count returned TenantPayments
    **/
    _count?: true | TenantPaymentCountAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to average
    **/
    _avg?: TenantPaymentAvgAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to sum
    **/
    _sum?: TenantPaymentSumAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the minimum value
    **/
    _min?: TenantPaymentMinAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the maximum value
    **/
    _max?: TenantPaymentMaxAggregateInputType
  }

  export type GetTenantPaymentAggregateType<T extends TenantPaymentAggregateArgs> = {
        [P in keyof T & keyof AggregateTenantPayment]: P extends '_count' | 'count'
      ? T[P] extends true
        ? number
        : GetScalarType<T[P], AggregateTenantPayment[P]>
      : GetScalarType<T[P], AggregateTenantPayment[P]>
  }




  export type TenantPaymentGroupByArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: TenantPaymentWhereInput
    orderBy?: TenantPaymentOrderByWithAggregationInput | TenantPaymentOrderByWithAggregationInput[]
    by: TenantPaymentScalarFieldEnum[] | TenantPaymentScalarFieldEnum
    having?: TenantPaymentScalarWhereWithAggregatesInput
    take?: number
    skip?: number
    _count?: TenantPaymentCountAggregateInputType | true
    _avg?: TenantPaymentAvgAggregateInputType
    _sum?: TenantPaymentSumAggregateInputType
    _min?: TenantPaymentMinAggregateInputType
    _max?: TenantPaymentMaxAggregateInputType
  }

  export type TenantPaymentGroupByOutputType = {
    id: string
    invoiceId: string
    amountCents: number
    channel: string
    reference: string | null
    recordedBy: string
    recordedAt: Date
    _count: TenantPaymentCountAggregateOutputType | null
    _avg: TenantPaymentAvgAggregateOutputType | null
    _sum: TenantPaymentSumAggregateOutputType | null
    _min: TenantPaymentMinAggregateOutputType | null
    _max: TenantPaymentMaxAggregateOutputType | null
  }

  type GetTenantPaymentGroupByPayload<T extends TenantPaymentGroupByArgs> = Prisma.PrismaPromise<
    Array<
      PickEnumerable<TenantPaymentGroupByOutputType, T['by']> &
        {
          [P in ((keyof T) & (keyof TenantPaymentGroupByOutputType))]: P extends '_count'
            ? T[P] extends boolean
              ? number
              : GetScalarType<T[P], TenantPaymentGroupByOutputType[P]>
            : GetScalarType<T[P], TenantPaymentGroupByOutputType[P]>
        }
      >
    >


  export type TenantPaymentSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    invoiceId?: boolean
    amountCents?: boolean
    channel?: boolean
    reference?: boolean
    recordedBy?: boolean
    recordedAt?: boolean
    invoice?: boolean | TenantInvoiceDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["tenantPayment"]>

  export type TenantPaymentSelectCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    invoiceId?: boolean
    amountCents?: boolean
    channel?: boolean
    reference?: boolean
    recordedBy?: boolean
    recordedAt?: boolean
    invoice?: boolean | TenantInvoiceDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["tenantPayment"]>

  export type TenantPaymentSelectUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    invoiceId?: boolean
    amountCents?: boolean
    channel?: boolean
    reference?: boolean
    recordedBy?: boolean
    recordedAt?: boolean
    invoice?: boolean | TenantInvoiceDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["tenantPayment"]>

  export type TenantPaymentSelectScalar = {
    id?: boolean
    invoiceId?: boolean
    amountCents?: boolean
    channel?: boolean
    reference?: boolean
    recordedBy?: boolean
    recordedAt?: boolean
  }

  export type TenantPaymentOmit<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetOmit<"id" | "invoiceId" | "amountCents" | "channel" | "reference" | "recordedBy" | "recordedAt", ExtArgs["result"]["tenantPayment"]>
  export type TenantPaymentInclude<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    invoice?: boolean | TenantInvoiceDefaultArgs<ExtArgs>
  }
  export type TenantPaymentIncludeCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    invoice?: boolean | TenantInvoiceDefaultArgs<ExtArgs>
  }
  export type TenantPaymentIncludeUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    invoice?: boolean | TenantInvoiceDefaultArgs<ExtArgs>
  }

  export type $TenantPaymentPayload<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    name: "TenantPayment"
    objects: {
      invoice: Prisma.$TenantInvoicePayload<ExtArgs>
    }
    scalars: $Extensions.GetPayloadResult<{
      id: string
      invoiceId: string
      amountCents: number
      channel: string
      reference: string | null
      recordedBy: string
      recordedAt: Date
    }, ExtArgs["result"]["tenantPayment"]>
    composites: {}
  }

  type TenantPaymentGetPayload<S extends boolean | null | undefined | TenantPaymentDefaultArgs> = $Result.GetResult<Prisma.$TenantPaymentPayload, S>

  type TenantPaymentCountArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> =
    Omit<TenantPaymentFindManyArgs, 'select' | 'include' | 'distinct' | 'omit'> & {
      select?: TenantPaymentCountAggregateInputType | true
    }

  export interface TenantPaymentDelegate<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> {
    [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['model']['TenantPayment'], meta: { name: 'TenantPayment' } }
    /**
     * Find zero or one TenantPayment that matches the filter.
     * @param {TenantPaymentFindUniqueArgs} args - Arguments to find a TenantPayment
     * @example
     * // Get one TenantPayment
     * const tenantPayment = await prisma.tenantPayment.findUnique({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUnique<T extends TenantPaymentFindUniqueArgs>(args: SelectSubset<T, TenantPaymentFindUniqueArgs<ExtArgs>>): Prisma__TenantPaymentClient<$Result.GetResult<Prisma.$TenantPaymentPayload<ExtArgs>, T, "findUnique", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find one TenantPayment that matches the filter or throw an error with `error.code='P2025'`
     * if no matches were found.
     * @param {TenantPaymentFindUniqueOrThrowArgs} args - Arguments to find a TenantPayment
     * @example
     * // Get one TenantPayment
     * const tenantPayment = await prisma.tenantPayment.findUniqueOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUniqueOrThrow<T extends TenantPaymentFindUniqueOrThrowArgs>(args: SelectSubset<T, TenantPaymentFindUniqueOrThrowArgs<ExtArgs>>): Prisma__TenantPaymentClient<$Result.GetResult<Prisma.$TenantPaymentPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first TenantPayment that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TenantPaymentFindFirstArgs} args - Arguments to find a TenantPayment
     * @example
     * // Get one TenantPayment
     * const tenantPayment = await prisma.tenantPayment.findFirst({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirst<T extends TenantPaymentFindFirstArgs>(args?: SelectSubset<T, TenantPaymentFindFirstArgs<ExtArgs>>): Prisma__TenantPaymentClient<$Result.GetResult<Prisma.$TenantPaymentPayload<ExtArgs>, T, "findFirst", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first TenantPayment that matches the filter or
     * throw `PrismaKnownClientError` with `P2025` code if no matches were found.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TenantPaymentFindFirstOrThrowArgs} args - Arguments to find a TenantPayment
     * @example
     * // Get one TenantPayment
     * const tenantPayment = await prisma.tenantPayment.findFirstOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirstOrThrow<T extends TenantPaymentFindFirstOrThrowArgs>(args?: SelectSubset<T, TenantPaymentFindFirstOrThrowArgs<ExtArgs>>): Prisma__TenantPaymentClient<$Result.GetResult<Prisma.$TenantPaymentPayload<ExtArgs>, T, "findFirstOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find zero or more TenantPayments that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TenantPaymentFindManyArgs} args - Arguments to filter and select certain fields only.
     * @example
     * // Get all TenantPayments
     * const tenantPayments = await prisma.tenantPayment.findMany()
     * 
     * // Get first 10 TenantPayments
     * const tenantPayments = await prisma.tenantPayment.findMany({ take: 10 })
     * 
     * // Only select the `id`
     * const tenantPaymentWithIdOnly = await prisma.tenantPayment.findMany({ select: { id: true } })
     * 
     */
    findMany<T extends TenantPaymentFindManyArgs>(args?: SelectSubset<T, TenantPaymentFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$TenantPaymentPayload<ExtArgs>, T, "findMany", GlobalOmitOptions>>

    /**
     * Create a TenantPayment.
     * @param {TenantPaymentCreateArgs} args - Arguments to create a TenantPayment.
     * @example
     * // Create one TenantPayment
     * const TenantPayment = await prisma.tenantPayment.create({
     *   data: {
     *     // ... data to create a TenantPayment
     *   }
     * })
     * 
     */
    create<T extends TenantPaymentCreateArgs>(args: SelectSubset<T, TenantPaymentCreateArgs<ExtArgs>>): Prisma__TenantPaymentClient<$Result.GetResult<Prisma.$TenantPaymentPayload<ExtArgs>, T, "create", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Create many TenantPayments.
     * @param {TenantPaymentCreateManyArgs} args - Arguments to create many TenantPayments.
     * @example
     * // Create many TenantPayments
     * const tenantPayment = await prisma.tenantPayment.createMany({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     *     
     */
    createMany<T extends TenantPaymentCreateManyArgs>(args?: SelectSubset<T, TenantPaymentCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create many TenantPayments and returns the data saved in the database.
     * @param {TenantPaymentCreateManyAndReturnArgs} args - Arguments to create many TenantPayments.
     * @example
     * // Create many TenantPayments
     * const tenantPayment = await prisma.tenantPayment.createManyAndReturn({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Create many TenantPayments and only return the `id`
     * const tenantPaymentWithIdOnly = await prisma.tenantPayment.createManyAndReturn({
     *   select: { id: true },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    createManyAndReturn<T extends TenantPaymentCreateManyAndReturnArgs>(args?: SelectSubset<T, TenantPaymentCreateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$TenantPaymentPayload<ExtArgs>, T, "createManyAndReturn", GlobalOmitOptions>>

    /**
     * Delete a TenantPayment.
     * @param {TenantPaymentDeleteArgs} args - Arguments to delete one TenantPayment.
     * @example
     * // Delete one TenantPayment
     * const TenantPayment = await prisma.tenantPayment.delete({
     *   where: {
     *     // ... filter to delete one TenantPayment
     *   }
     * })
     * 
     */
    delete<T extends TenantPaymentDeleteArgs>(args: SelectSubset<T, TenantPaymentDeleteArgs<ExtArgs>>): Prisma__TenantPaymentClient<$Result.GetResult<Prisma.$TenantPaymentPayload<ExtArgs>, T, "delete", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Update one TenantPayment.
     * @param {TenantPaymentUpdateArgs} args - Arguments to update one TenantPayment.
     * @example
     * // Update one TenantPayment
     * const tenantPayment = await prisma.tenantPayment.update({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    update<T extends TenantPaymentUpdateArgs>(args: SelectSubset<T, TenantPaymentUpdateArgs<ExtArgs>>): Prisma__TenantPaymentClient<$Result.GetResult<Prisma.$TenantPaymentPayload<ExtArgs>, T, "update", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Delete zero or more TenantPayments.
     * @param {TenantPaymentDeleteManyArgs} args - Arguments to filter TenantPayments to delete.
     * @example
     * // Delete a few TenantPayments
     * const { count } = await prisma.tenantPayment.deleteMany({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     * 
     */
    deleteMany<T extends TenantPaymentDeleteManyArgs>(args?: SelectSubset<T, TenantPaymentDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more TenantPayments.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TenantPaymentUpdateManyArgs} args - Arguments to update one or more rows.
     * @example
     * // Update many TenantPayments
     * const tenantPayment = await prisma.tenantPayment.updateMany({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    updateMany<T extends TenantPaymentUpdateManyArgs>(args: SelectSubset<T, TenantPaymentUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more TenantPayments and returns the data updated in the database.
     * @param {TenantPaymentUpdateManyAndReturnArgs} args - Arguments to update many TenantPayments.
     * @example
     * // Update many TenantPayments
     * const tenantPayment = await prisma.tenantPayment.updateManyAndReturn({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Update zero or more TenantPayments and only return the `id`
     * const tenantPaymentWithIdOnly = await prisma.tenantPayment.updateManyAndReturn({
     *   select: { id: true },
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    updateManyAndReturn<T extends TenantPaymentUpdateManyAndReturnArgs>(args: SelectSubset<T, TenantPaymentUpdateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$TenantPaymentPayload<ExtArgs>, T, "updateManyAndReturn", GlobalOmitOptions>>

    /**
     * Create or update one TenantPayment.
     * @param {TenantPaymentUpsertArgs} args - Arguments to update or create a TenantPayment.
     * @example
     * // Update or create a TenantPayment
     * const tenantPayment = await prisma.tenantPayment.upsert({
     *   create: {
     *     // ... data to create a TenantPayment
     *   },
     *   update: {
     *     // ... in case it already exists, update
     *   },
     *   where: {
     *     // ... the filter for the TenantPayment we want to update
     *   }
     * })
     */
    upsert<T extends TenantPaymentUpsertArgs>(args: SelectSubset<T, TenantPaymentUpsertArgs<ExtArgs>>): Prisma__TenantPaymentClient<$Result.GetResult<Prisma.$TenantPaymentPayload<ExtArgs>, T, "upsert", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>


    /**
     * Count the number of TenantPayments.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TenantPaymentCountArgs} args - Arguments to filter TenantPayments to count.
     * @example
     * // Count the number of TenantPayments
     * const count = await prisma.tenantPayment.count({
     *   where: {
     *     // ... the filter for the TenantPayments we want to count
     *   }
     * })
    **/
    count<T extends TenantPaymentCountArgs>(
      args?: Subset<T, TenantPaymentCountArgs>,
    ): Prisma.PrismaPromise<
      T extends $Utils.Record<'select', any>
        ? T['select'] extends true
          ? number
          : GetScalarType<T['select'], TenantPaymentCountAggregateOutputType>
        : number
    >

    /**
     * Allows you to perform aggregations operations on a TenantPayment.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TenantPaymentAggregateArgs} args - Select which aggregations you would like to apply and on what fields.
     * @example
     * // Ordered by age ascending
     * // Where email contains prisma.io
     * // Limited to the 10 users
     * const aggregations = await prisma.user.aggregate({
     *   _avg: {
     *     age: true,
     *   },
     *   where: {
     *     email: {
     *       contains: "prisma.io",
     *     },
     *   },
     *   orderBy: {
     *     age: "asc",
     *   },
     *   take: 10,
     * })
    **/
    aggregate<T extends TenantPaymentAggregateArgs>(args: Subset<T, TenantPaymentAggregateArgs>): Prisma.PrismaPromise<GetTenantPaymentAggregateType<T>>

    /**
     * Group by TenantPayment.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TenantPaymentGroupByArgs} args - Group by arguments.
     * @example
     * // Group by city, order by createdAt, get count
     * const result = await prisma.user.groupBy({
     *   by: ['city', 'createdAt'],
     *   orderBy: {
     *     createdAt: true
     *   },
     *   _count: {
     *     _all: true
     *   },
     * })
     * 
    **/
    groupBy<
      T extends TenantPaymentGroupByArgs,
      HasSelectOrTake extends Or<
        Extends<'skip', Keys<T>>,
        Extends<'take', Keys<T>>
      >,
      OrderByArg extends True extends HasSelectOrTake
        ? { orderBy: TenantPaymentGroupByArgs['orderBy'] }
        : { orderBy?: TenantPaymentGroupByArgs['orderBy'] },
      OrderFields extends ExcludeUnderscoreKeys<Keys<MaybeTupleToUnion<T['orderBy']>>>,
      ByFields extends MaybeTupleToUnion<T['by']>,
      ByValid extends Has<ByFields, OrderFields>,
      HavingFields extends GetHavingFields<T['having']>,
      HavingValid extends Has<ByFields, HavingFields>,
      ByEmpty extends T['by'] extends never[] ? True : False,
      InputErrors extends ByEmpty extends True
      ? `Error: "by" must not be empty.`
      : HavingValid extends False
      ? {
          [P in HavingFields]: P extends ByFields
            ? never
            : P extends string
            ? `Error: Field "${P}" used in "having" needs to be provided in "by".`
            : [
                Error,
                'Field ',
                P,
                ` in "having" needs to be provided in "by"`,
              ]
        }[HavingFields]
      : 'take' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "take", you also need to provide "orderBy"'
      : 'skip' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "skip", you also need to provide "orderBy"'
      : ByValid extends True
      ? {}
      : {
          [P in OrderFields]: P extends ByFields
            ? never
            : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
        }[OrderFields]
    >(args: SubsetIntersection<T, TenantPaymentGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetTenantPaymentGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>
  /**
   * Fields of the TenantPayment model
   */
  readonly fields: TenantPaymentFieldRefs;
  }

  /**
   * The delegate class that acts as a "Promise-like" for TenantPayment.
   * Why is this prefixed with `Prisma__`?
   * Because we want to prevent naming conflicts as mentioned in
   * https://github.com/prisma/prisma-client-js/issues/707
   */
  export interface Prisma__TenantPaymentClient<T, Null = never, ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise"
    invoice<T extends TenantInvoiceDefaultArgs<ExtArgs> = {}>(args?: Subset<T, TenantInvoiceDefaultArgs<ExtArgs>>): Prisma__TenantInvoiceClient<$Result.GetResult<Prisma.$TenantInvoicePayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | Null, Null, ExtArgs, GlobalOmitOptions>
    /**
     * Attaches callbacks for the resolution and/or rejection of the Promise.
     * @param onfulfilled The callback to execute when the Promise is resolved.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of which ever callback is executed.
     */
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): $Utils.JsPromise<TResult1 | TResult2>
    /**
     * Attaches a callback for only the rejection of the Promise.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of the callback.
     */
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): $Utils.JsPromise<T | TResult>
    /**
     * Attaches a callback that is invoked when the Promise is settled (fulfilled or rejected). The
     * resolved value cannot be modified from the callback.
     * @param onfinally The callback to execute when the Promise is settled (fulfilled or rejected).
     * @returns A Promise for the completion of the callback.
     */
    finally(onfinally?: (() => void) | undefined | null): $Utils.JsPromise<T>
  }




  /**
   * Fields of the TenantPayment model
   */
  interface TenantPaymentFieldRefs {
    readonly id: FieldRef<"TenantPayment", 'String'>
    readonly invoiceId: FieldRef<"TenantPayment", 'String'>
    readonly amountCents: FieldRef<"TenantPayment", 'Int'>
    readonly channel: FieldRef<"TenantPayment", 'String'>
    readonly reference: FieldRef<"TenantPayment", 'String'>
    readonly recordedBy: FieldRef<"TenantPayment", 'String'>
    readonly recordedAt: FieldRef<"TenantPayment", 'DateTime'>
  }
    

  // Custom InputTypes
  /**
   * TenantPayment findUnique
   */
  export type TenantPaymentFindUniqueArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TenantPayment
     */
    select?: TenantPaymentSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TenantPayment
     */
    omit?: TenantPaymentOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantPaymentInclude<ExtArgs> | null
    /**
     * Filter, which TenantPayment to fetch.
     */
    where: TenantPaymentWhereUniqueInput
  }

  /**
   * TenantPayment findUniqueOrThrow
   */
  export type TenantPaymentFindUniqueOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TenantPayment
     */
    select?: TenantPaymentSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TenantPayment
     */
    omit?: TenantPaymentOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantPaymentInclude<ExtArgs> | null
    /**
     * Filter, which TenantPayment to fetch.
     */
    where: TenantPaymentWhereUniqueInput
  }

  /**
   * TenantPayment findFirst
   */
  export type TenantPaymentFindFirstArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TenantPayment
     */
    select?: TenantPaymentSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TenantPayment
     */
    omit?: TenantPaymentOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantPaymentInclude<ExtArgs> | null
    /**
     * Filter, which TenantPayment to fetch.
     */
    where?: TenantPaymentWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of TenantPayments to fetch.
     */
    orderBy?: TenantPaymentOrderByWithRelationInput | TenantPaymentOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for TenantPayments.
     */
    cursor?: TenantPaymentWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` TenantPayments from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` TenantPayments.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of TenantPayments.
     */
    distinct?: TenantPaymentScalarFieldEnum | TenantPaymentScalarFieldEnum[]
  }

  /**
   * TenantPayment findFirstOrThrow
   */
  export type TenantPaymentFindFirstOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TenantPayment
     */
    select?: TenantPaymentSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TenantPayment
     */
    omit?: TenantPaymentOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantPaymentInclude<ExtArgs> | null
    /**
     * Filter, which TenantPayment to fetch.
     */
    where?: TenantPaymentWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of TenantPayments to fetch.
     */
    orderBy?: TenantPaymentOrderByWithRelationInput | TenantPaymentOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for TenantPayments.
     */
    cursor?: TenantPaymentWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` TenantPayments from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` TenantPayments.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of TenantPayments.
     */
    distinct?: TenantPaymentScalarFieldEnum | TenantPaymentScalarFieldEnum[]
  }

  /**
   * TenantPayment findMany
   */
  export type TenantPaymentFindManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TenantPayment
     */
    select?: TenantPaymentSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TenantPayment
     */
    omit?: TenantPaymentOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantPaymentInclude<ExtArgs> | null
    /**
     * Filter, which TenantPayments to fetch.
     */
    where?: TenantPaymentWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of TenantPayments to fetch.
     */
    orderBy?: TenantPaymentOrderByWithRelationInput | TenantPaymentOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for listing TenantPayments.
     */
    cursor?: TenantPaymentWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` TenantPayments from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` TenantPayments.
     */
    skip?: number
    distinct?: TenantPaymentScalarFieldEnum | TenantPaymentScalarFieldEnum[]
  }

  /**
   * TenantPayment create
   */
  export type TenantPaymentCreateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TenantPayment
     */
    select?: TenantPaymentSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TenantPayment
     */
    omit?: TenantPaymentOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantPaymentInclude<ExtArgs> | null
    /**
     * The data needed to create a TenantPayment.
     */
    data: XOR<TenantPaymentCreateInput, TenantPaymentUncheckedCreateInput>
  }

  /**
   * TenantPayment createMany
   */
  export type TenantPaymentCreateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to create many TenantPayments.
     */
    data: TenantPaymentCreateManyInput | TenantPaymentCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * TenantPayment createManyAndReturn
   */
  export type TenantPaymentCreateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TenantPayment
     */
    select?: TenantPaymentSelectCreateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the TenantPayment
     */
    omit?: TenantPaymentOmit<ExtArgs> | null
    /**
     * The data used to create many TenantPayments.
     */
    data: TenantPaymentCreateManyInput | TenantPaymentCreateManyInput[]
    skipDuplicates?: boolean
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantPaymentIncludeCreateManyAndReturn<ExtArgs> | null
  }

  /**
   * TenantPayment update
   */
  export type TenantPaymentUpdateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TenantPayment
     */
    select?: TenantPaymentSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TenantPayment
     */
    omit?: TenantPaymentOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantPaymentInclude<ExtArgs> | null
    /**
     * The data needed to update a TenantPayment.
     */
    data: XOR<TenantPaymentUpdateInput, TenantPaymentUncheckedUpdateInput>
    /**
     * Choose, which TenantPayment to update.
     */
    where: TenantPaymentWhereUniqueInput
  }

  /**
   * TenantPayment updateMany
   */
  export type TenantPaymentUpdateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to update TenantPayments.
     */
    data: XOR<TenantPaymentUpdateManyMutationInput, TenantPaymentUncheckedUpdateManyInput>
    /**
     * Filter which TenantPayments to update
     */
    where?: TenantPaymentWhereInput
    /**
     * Limit how many TenantPayments to update.
     */
    limit?: number
  }

  /**
   * TenantPayment updateManyAndReturn
   */
  export type TenantPaymentUpdateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TenantPayment
     */
    select?: TenantPaymentSelectUpdateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the TenantPayment
     */
    omit?: TenantPaymentOmit<ExtArgs> | null
    /**
     * The data used to update TenantPayments.
     */
    data: XOR<TenantPaymentUpdateManyMutationInput, TenantPaymentUncheckedUpdateManyInput>
    /**
     * Filter which TenantPayments to update
     */
    where?: TenantPaymentWhereInput
    /**
     * Limit how many TenantPayments to update.
     */
    limit?: number
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantPaymentIncludeUpdateManyAndReturn<ExtArgs> | null
  }

  /**
   * TenantPayment upsert
   */
  export type TenantPaymentUpsertArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TenantPayment
     */
    select?: TenantPaymentSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TenantPayment
     */
    omit?: TenantPaymentOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantPaymentInclude<ExtArgs> | null
    /**
     * The filter to search for the TenantPayment to update in case it exists.
     */
    where: TenantPaymentWhereUniqueInput
    /**
     * In case the TenantPayment found by the `where` argument doesn't exist, create a new TenantPayment with this data.
     */
    create: XOR<TenantPaymentCreateInput, TenantPaymentUncheckedCreateInput>
    /**
     * In case the TenantPayment was found with the provided `where` argument, update it with this data.
     */
    update: XOR<TenantPaymentUpdateInput, TenantPaymentUncheckedUpdateInput>
  }

  /**
   * TenantPayment delete
   */
  export type TenantPaymentDeleteArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TenantPayment
     */
    select?: TenantPaymentSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TenantPayment
     */
    omit?: TenantPaymentOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantPaymentInclude<ExtArgs> | null
    /**
     * Filter which TenantPayment to delete.
     */
    where: TenantPaymentWhereUniqueInput
  }

  /**
   * TenantPayment deleteMany
   */
  export type TenantPaymentDeleteManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which TenantPayments to delete
     */
    where?: TenantPaymentWhereInput
    /**
     * Limit how many TenantPayments to delete.
     */
    limit?: number
  }

  /**
   * TenantPayment without action
   */
  export type TenantPaymentDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the TenantPayment
     */
    select?: TenantPaymentSelect<ExtArgs> | null
    /**
     * Omit specific fields from the TenantPayment
     */
    omit?: TenantPaymentOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TenantPaymentInclude<ExtArgs> | null
  }


  /**
   * Model UserIndex
   */

  export type AggregateUserIndex = {
    _count: UserIndexCountAggregateOutputType | null
    _min: UserIndexMinAggregateOutputType | null
    _max: UserIndexMaxAggregateOutputType | null
  }

  export type UserIndexMinAggregateOutputType = {
    id: string | null
    email: string | null
    tenantId: string | null
    userId: string | null
    role: string | null
    createdAt: Date | null
  }

  export type UserIndexMaxAggregateOutputType = {
    id: string | null
    email: string | null
    tenantId: string | null
    userId: string | null
    role: string | null
    createdAt: Date | null
  }

  export type UserIndexCountAggregateOutputType = {
    id: number
    email: number
    tenantId: number
    userId: number
    role: number
    createdAt: number
    _all: number
  }


  export type UserIndexMinAggregateInputType = {
    id?: true
    email?: true
    tenantId?: true
    userId?: true
    role?: true
    createdAt?: true
  }

  export type UserIndexMaxAggregateInputType = {
    id?: true
    email?: true
    tenantId?: true
    userId?: true
    role?: true
    createdAt?: true
  }

  export type UserIndexCountAggregateInputType = {
    id?: true
    email?: true
    tenantId?: true
    userId?: true
    role?: true
    createdAt?: true
    _all?: true
  }

  export type UserIndexAggregateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which UserIndex to aggregate.
     */
    where?: UserIndexWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of UserIndices to fetch.
     */
    orderBy?: UserIndexOrderByWithRelationInput | UserIndexOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the start position
     */
    cursor?: UserIndexWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` UserIndices from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` UserIndices.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Count returned UserIndices
    **/
    _count?: true | UserIndexCountAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the minimum value
    **/
    _min?: UserIndexMinAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the maximum value
    **/
    _max?: UserIndexMaxAggregateInputType
  }

  export type GetUserIndexAggregateType<T extends UserIndexAggregateArgs> = {
        [P in keyof T & keyof AggregateUserIndex]: P extends '_count' | 'count'
      ? T[P] extends true
        ? number
        : GetScalarType<T[P], AggregateUserIndex[P]>
      : GetScalarType<T[P], AggregateUserIndex[P]>
  }




  export type UserIndexGroupByArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: UserIndexWhereInput
    orderBy?: UserIndexOrderByWithAggregationInput | UserIndexOrderByWithAggregationInput[]
    by: UserIndexScalarFieldEnum[] | UserIndexScalarFieldEnum
    having?: UserIndexScalarWhereWithAggregatesInput
    take?: number
    skip?: number
    _count?: UserIndexCountAggregateInputType | true
    _min?: UserIndexMinAggregateInputType
    _max?: UserIndexMaxAggregateInputType
  }

  export type UserIndexGroupByOutputType = {
    id: string
    email: string
    tenantId: string
    userId: string | null
    role: string | null
    createdAt: Date
    _count: UserIndexCountAggregateOutputType | null
    _min: UserIndexMinAggregateOutputType | null
    _max: UserIndexMaxAggregateOutputType | null
  }

  type GetUserIndexGroupByPayload<T extends UserIndexGroupByArgs> = Prisma.PrismaPromise<
    Array<
      PickEnumerable<UserIndexGroupByOutputType, T['by']> &
        {
          [P in ((keyof T) & (keyof UserIndexGroupByOutputType))]: P extends '_count'
            ? T[P] extends boolean
              ? number
              : GetScalarType<T[P], UserIndexGroupByOutputType[P]>
            : GetScalarType<T[P], UserIndexGroupByOutputType[P]>
        }
      >
    >


  export type UserIndexSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    email?: boolean
    tenantId?: boolean
    userId?: boolean
    role?: boolean
    createdAt?: boolean
    tenant?: boolean | TenantDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["userIndex"]>

  export type UserIndexSelectCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    email?: boolean
    tenantId?: boolean
    userId?: boolean
    role?: boolean
    createdAt?: boolean
    tenant?: boolean | TenantDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["userIndex"]>

  export type UserIndexSelectUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    email?: boolean
    tenantId?: boolean
    userId?: boolean
    role?: boolean
    createdAt?: boolean
    tenant?: boolean | TenantDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["userIndex"]>

  export type UserIndexSelectScalar = {
    id?: boolean
    email?: boolean
    tenantId?: boolean
    userId?: boolean
    role?: boolean
    createdAt?: boolean
  }

  export type UserIndexOmit<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetOmit<"id" | "email" | "tenantId" | "userId" | "role" | "createdAt", ExtArgs["result"]["userIndex"]>
  export type UserIndexInclude<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    tenant?: boolean | TenantDefaultArgs<ExtArgs>
  }
  export type UserIndexIncludeCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    tenant?: boolean | TenantDefaultArgs<ExtArgs>
  }
  export type UserIndexIncludeUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    tenant?: boolean | TenantDefaultArgs<ExtArgs>
  }

  export type $UserIndexPayload<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    name: "UserIndex"
    objects: {
      tenant: Prisma.$TenantPayload<ExtArgs>
    }
    scalars: $Extensions.GetPayloadResult<{
      id: string
      email: string
      tenantId: string
      userId: string | null
      role: string | null
      createdAt: Date
    }, ExtArgs["result"]["userIndex"]>
    composites: {}
  }

  type UserIndexGetPayload<S extends boolean | null | undefined | UserIndexDefaultArgs> = $Result.GetResult<Prisma.$UserIndexPayload, S>

  type UserIndexCountArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> =
    Omit<UserIndexFindManyArgs, 'select' | 'include' | 'distinct' | 'omit'> & {
      select?: UserIndexCountAggregateInputType | true
    }

  export interface UserIndexDelegate<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> {
    [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['model']['UserIndex'], meta: { name: 'UserIndex' } }
    /**
     * Find zero or one UserIndex that matches the filter.
     * @param {UserIndexFindUniqueArgs} args - Arguments to find a UserIndex
     * @example
     * // Get one UserIndex
     * const userIndex = await prisma.userIndex.findUnique({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUnique<T extends UserIndexFindUniqueArgs>(args: SelectSubset<T, UserIndexFindUniqueArgs<ExtArgs>>): Prisma__UserIndexClient<$Result.GetResult<Prisma.$UserIndexPayload<ExtArgs>, T, "findUnique", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find one UserIndex that matches the filter or throw an error with `error.code='P2025'`
     * if no matches were found.
     * @param {UserIndexFindUniqueOrThrowArgs} args - Arguments to find a UserIndex
     * @example
     * // Get one UserIndex
     * const userIndex = await prisma.userIndex.findUniqueOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUniqueOrThrow<T extends UserIndexFindUniqueOrThrowArgs>(args: SelectSubset<T, UserIndexFindUniqueOrThrowArgs<ExtArgs>>): Prisma__UserIndexClient<$Result.GetResult<Prisma.$UserIndexPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first UserIndex that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {UserIndexFindFirstArgs} args - Arguments to find a UserIndex
     * @example
     * // Get one UserIndex
     * const userIndex = await prisma.userIndex.findFirst({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirst<T extends UserIndexFindFirstArgs>(args?: SelectSubset<T, UserIndexFindFirstArgs<ExtArgs>>): Prisma__UserIndexClient<$Result.GetResult<Prisma.$UserIndexPayload<ExtArgs>, T, "findFirst", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first UserIndex that matches the filter or
     * throw `PrismaKnownClientError` with `P2025` code if no matches were found.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {UserIndexFindFirstOrThrowArgs} args - Arguments to find a UserIndex
     * @example
     * // Get one UserIndex
     * const userIndex = await prisma.userIndex.findFirstOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirstOrThrow<T extends UserIndexFindFirstOrThrowArgs>(args?: SelectSubset<T, UserIndexFindFirstOrThrowArgs<ExtArgs>>): Prisma__UserIndexClient<$Result.GetResult<Prisma.$UserIndexPayload<ExtArgs>, T, "findFirstOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find zero or more UserIndices that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {UserIndexFindManyArgs} args - Arguments to filter and select certain fields only.
     * @example
     * // Get all UserIndices
     * const userIndices = await prisma.userIndex.findMany()
     * 
     * // Get first 10 UserIndices
     * const userIndices = await prisma.userIndex.findMany({ take: 10 })
     * 
     * // Only select the `id`
     * const userIndexWithIdOnly = await prisma.userIndex.findMany({ select: { id: true } })
     * 
     */
    findMany<T extends UserIndexFindManyArgs>(args?: SelectSubset<T, UserIndexFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$UserIndexPayload<ExtArgs>, T, "findMany", GlobalOmitOptions>>

    /**
     * Create a UserIndex.
     * @param {UserIndexCreateArgs} args - Arguments to create a UserIndex.
     * @example
     * // Create one UserIndex
     * const UserIndex = await prisma.userIndex.create({
     *   data: {
     *     // ... data to create a UserIndex
     *   }
     * })
     * 
     */
    create<T extends UserIndexCreateArgs>(args: SelectSubset<T, UserIndexCreateArgs<ExtArgs>>): Prisma__UserIndexClient<$Result.GetResult<Prisma.$UserIndexPayload<ExtArgs>, T, "create", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Create many UserIndices.
     * @param {UserIndexCreateManyArgs} args - Arguments to create many UserIndices.
     * @example
     * // Create many UserIndices
     * const userIndex = await prisma.userIndex.createMany({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     *     
     */
    createMany<T extends UserIndexCreateManyArgs>(args?: SelectSubset<T, UserIndexCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create many UserIndices and returns the data saved in the database.
     * @param {UserIndexCreateManyAndReturnArgs} args - Arguments to create many UserIndices.
     * @example
     * // Create many UserIndices
     * const userIndex = await prisma.userIndex.createManyAndReturn({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Create many UserIndices and only return the `id`
     * const userIndexWithIdOnly = await prisma.userIndex.createManyAndReturn({
     *   select: { id: true },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    createManyAndReturn<T extends UserIndexCreateManyAndReturnArgs>(args?: SelectSubset<T, UserIndexCreateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$UserIndexPayload<ExtArgs>, T, "createManyAndReturn", GlobalOmitOptions>>

    /**
     * Delete a UserIndex.
     * @param {UserIndexDeleteArgs} args - Arguments to delete one UserIndex.
     * @example
     * // Delete one UserIndex
     * const UserIndex = await prisma.userIndex.delete({
     *   where: {
     *     // ... filter to delete one UserIndex
     *   }
     * })
     * 
     */
    delete<T extends UserIndexDeleteArgs>(args: SelectSubset<T, UserIndexDeleteArgs<ExtArgs>>): Prisma__UserIndexClient<$Result.GetResult<Prisma.$UserIndexPayload<ExtArgs>, T, "delete", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Update one UserIndex.
     * @param {UserIndexUpdateArgs} args - Arguments to update one UserIndex.
     * @example
     * // Update one UserIndex
     * const userIndex = await prisma.userIndex.update({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    update<T extends UserIndexUpdateArgs>(args: SelectSubset<T, UserIndexUpdateArgs<ExtArgs>>): Prisma__UserIndexClient<$Result.GetResult<Prisma.$UserIndexPayload<ExtArgs>, T, "update", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Delete zero or more UserIndices.
     * @param {UserIndexDeleteManyArgs} args - Arguments to filter UserIndices to delete.
     * @example
     * // Delete a few UserIndices
     * const { count } = await prisma.userIndex.deleteMany({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     * 
     */
    deleteMany<T extends UserIndexDeleteManyArgs>(args?: SelectSubset<T, UserIndexDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more UserIndices.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {UserIndexUpdateManyArgs} args - Arguments to update one or more rows.
     * @example
     * // Update many UserIndices
     * const userIndex = await prisma.userIndex.updateMany({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    updateMany<T extends UserIndexUpdateManyArgs>(args: SelectSubset<T, UserIndexUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more UserIndices and returns the data updated in the database.
     * @param {UserIndexUpdateManyAndReturnArgs} args - Arguments to update many UserIndices.
     * @example
     * // Update many UserIndices
     * const userIndex = await prisma.userIndex.updateManyAndReturn({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Update zero or more UserIndices and only return the `id`
     * const userIndexWithIdOnly = await prisma.userIndex.updateManyAndReturn({
     *   select: { id: true },
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    updateManyAndReturn<T extends UserIndexUpdateManyAndReturnArgs>(args: SelectSubset<T, UserIndexUpdateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$UserIndexPayload<ExtArgs>, T, "updateManyAndReturn", GlobalOmitOptions>>

    /**
     * Create or update one UserIndex.
     * @param {UserIndexUpsertArgs} args - Arguments to update or create a UserIndex.
     * @example
     * // Update or create a UserIndex
     * const userIndex = await prisma.userIndex.upsert({
     *   create: {
     *     // ... data to create a UserIndex
     *   },
     *   update: {
     *     // ... in case it already exists, update
     *   },
     *   where: {
     *     // ... the filter for the UserIndex we want to update
     *   }
     * })
     */
    upsert<T extends UserIndexUpsertArgs>(args: SelectSubset<T, UserIndexUpsertArgs<ExtArgs>>): Prisma__UserIndexClient<$Result.GetResult<Prisma.$UserIndexPayload<ExtArgs>, T, "upsert", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>


    /**
     * Count the number of UserIndices.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {UserIndexCountArgs} args - Arguments to filter UserIndices to count.
     * @example
     * // Count the number of UserIndices
     * const count = await prisma.userIndex.count({
     *   where: {
     *     // ... the filter for the UserIndices we want to count
     *   }
     * })
    **/
    count<T extends UserIndexCountArgs>(
      args?: Subset<T, UserIndexCountArgs>,
    ): Prisma.PrismaPromise<
      T extends $Utils.Record<'select', any>
        ? T['select'] extends true
          ? number
          : GetScalarType<T['select'], UserIndexCountAggregateOutputType>
        : number
    >

    /**
     * Allows you to perform aggregations operations on a UserIndex.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {UserIndexAggregateArgs} args - Select which aggregations you would like to apply and on what fields.
     * @example
     * // Ordered by age ascending
     * // Where email contains prisma.io
     * // Limited to the 10 users
     * const aggregations = await prisma.user.aggregate({
     *   _avg: {
     *     age: true,
     *   },
     *   where: {
     *     email: {
     *       contains: "prisma.io",
     *     },
     *   },
     *   orderBy: {
     *     age: "asc",
     *   },
     *   take: 10,
     * })
    **/
    aggregate<T extends UserIndexAggregateArgs>(args: Subset<T, UserIndexAggregateArgs>): Prisma.PrismaPromise<GetUserIndexAggregateType<T>>

    /**
     * Group by UserIndex.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {UserIndexGroupByArgs} args - Group by arguments.
     * @example
     * // Group by city, order by createdAt, get count
     * const result = await prisma.user.groupBy({
     *   by: ['city', 'createdAt'],
     *   orderBy: {
     *     createdAt: true
     *   },
     *   _count: {
     *     _all: true
     *   },
     * })
     * 
    **/
    groupBy<
      T extends UserIndexGroupByArgs,
      HasSelectOrTake extends Or<
        Extends<'skip', Keys<T>>,
        Extends<'take', Keys<T>>
      >,
      OrderByArg extends True extends HasSelectOrTake
        ? { orderBy: UserIndexGroupByArgs['orderBy'] }
        : { orderBy?: UserIndexGroupByArgs['orderBy'] },
      OrderFields extends ExcludeUnderscoreKeys<Keys<MaybeTupleToUnion<T['orderBy']>>>,
      ByFields extends MaybeTupleToUnion<T['by']>,
      ByValid extends Has<ByFields, OrderFields>,
      HavingFields extends GetHavingFields<T['having']>,
      HavingValid extends Has<ByFields, HavingFields>,
      ByEmpty extends T['by'] extends never[] ? True : False,
      InputErrors extends ByEmpty extends True
      ? `Error: "by" must not be empty.`
      : HavingValid extends False
      ? {
          [P in HavingFields]: P extends ByFields
            ? never
            : P extends string
            ? `Error: Field "${P}" used in "having" needs to be provided in "by".`
            : [
                Error,
                'Field ',
                P,
                ` in "having" needs to be provided in "by"`,
              ]
        }[HavingFields]
      : 'take' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "take", you also need to provide "orderBy"'
      : 'skip' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "skip", you also need to provide "orderBy"'
      : ByValid extends True
      ? {}
      : {
          [P in OrderFields]: P extends ByFields
            ? never
            : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
        }[OrderFields]
    >(args: SubsetIntersection<T, UserIndexGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetUserIndexGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>
  /**
   * Fields of the UserIndex model
   */
  readonly fields: UserIndexFieldRefs;
  }

  /**
   * The delegate class that acts as a "Promise-like" for UserIndex.
   * Why is this prefixed with `Prisma__`?
   * Because we want to prevent naming conflicts as mentioned in
   * https://github.com/prisma/prisma-client-js/issues/707
   */
  export interface Prisma__UserIndexClient<T, Null = never, ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise"
    tenant<T extends TenantDefaultArgs<ExtArgs> = {}>(args?: Subset<T, TenantDefaultArgs<ExtArgs>>): Prisma__TenantClient<$Result.GetResult<Prisma.$TenantPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | Null, Null, ExtArgs, GlobalOmitOptions>
    /**
     * Attaches callbacks for the resolution and/or rejection of the Promise.
     * @param onfulfilled The callback to execute when the Promise is resolved.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of which ever callback is executed.
     */
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): $Utils.JsPromise<TResult1 | TResult2>
    /**
     * Attaches a callback for only the rejection of the Promise.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of the callback.
     */
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): $Utils.JsPromise<T | TResult>
    /**
     * Attaches a callback that is invoked when the Promise is settled (fulfilled or rejected). The
     * resolved value cannot be modified from the callback.
     * @param onfinally The callback to execute when the Promise is settled (fulfilled or rejected).
     * @returns A Promise for the completion of the callback.
     */
    finally(onfinally?: (() => void) | undefined | null): $Utils.JsPromise<T>
  }




  /**
   * Fields of the UserIndex model
   */
  interface UserIndexFieldRefs {
    readonly id: FieldRef<"UserIndex", 'String'>
    readonly email: FieldRef<"UserIndex", 'String'>
    readonly tenantId: FieldRef<"UserIndex", 'String'>
    readonly userId: FieldRef<"UserIndex", 'String'>
    readonly role: FieldRef<"UserIndex", 'String'>
    readonly createdAt: FieldRef<"UserIndex", 'DateTime'>
  }
    

  // Custom InputTypes
  /**
   * UserIndex findUnique
   */
  export type UserIndexFindUniqueArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the UserIndex
     */
    select?: UserIndexSelect<ExtArgs> | null
    /**
     * Omit specific fields from the UserIndex
     */
    omit?: UserIndexOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserIndexInclude<ExtArgs> | null
    /**
     * Filter, which UserIndex to fetch.
     */
    where: UserIndexWhereUniqueInput
  }

  /**
   * UserIndex findUniqueOrThrow
   */
  export type UserIndexFindUniqueOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the UserIndex
     */
    select?: UserIndexSelect<ExtArgs> | null
    /**
     * Omit specific fields from the UserIndex
     */
    omit?: UserIndexOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserIndexInclude<ExtArgs> | null
    /**
     * Filter, which UserIndex to fetch.
     */
    where: UserIndexWhereUniqueInput
  }

  /**
   * UserIndex findFirst
   */
  export type UserIndexFindFirstArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the UserIndex
     */
    select?: UserIndexSelect<ExtArgs> | null
    /**
     * Omit specific fields from the UserIndex
     */
    omit?: UserIndexOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserIndexInclude<ExtArgs> | null
    /**
     * Filter, which UserIndex to fetch.
     */
    where?: UserIndexWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of UserIndices to fetch.
     */
    orderBy?: UserIndexOrderByWithRelationInput | UserIndexOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for UserIndices.
     */
    cursor?: UserIndexWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` UserIndices from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` UserIndices.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of UserIndices.
     */
    distinct?: UserIndexScalarFieldEnum | UserIndexScalarFieldEnum[]
  }

  /**
   * UserIndex findFirstOrThrow
   */
  export type UserIndexFindFirstOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the UserIndex
     */
    select?: UserIndexSelect<ExtArgs> | null
    /**
     * Omit specific fields from the UserIndex
     */
    omit?: UserIndexOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserIndexInclude<ExtArgs> | null
    /**
     * Filter, which UserIndex to fetch.
     */
    where?: UserIndexWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of UserIndices to fetch.
     */
    orderBy?: UserIndexOrderByWithRelationInput | UserIndexOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for UserIndices.
     */
    cursor?: UserIndexWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` UserIndices from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` UserIndices.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of UserIndices.
     */
    distinct?: UserIndexScalarFieldEnum | UserIndexScalarFieldEnum[]
  }

  /**
   * UserIndex findMany
   */
  export type UserIndexFindManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the UserIndex
     */
    select?: UserIndexSelect<ExtArgs> | null
    /**
     * Omit specific fields from the UserIndex
     */
    omit?: UserIndexOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserIndexInclude<ExtArgs> | null
    /**
     * Filter, which UserIndices to fetch.
     */
    where?: UserIndexWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of UserIndices to fetch.
     */
    orderBy?: UserIndexOrderByWithRelationInput | UserIndexOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for listing UserIndices.
     */
    cursor?: UserIndexWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` UserIndices from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` UserIndices.
     */
    skip?: number
    distinct?: UserIndexScalarFieldEnum | UserIndexScalarFieldEnum[]
  }

  /**
   * UserIndex create
   */
  export type UserIndexCreateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the UserIndex
     */
    select?: UserIndexSelect<ExtArgs> | null
    /**
     * Omit specific fields from the UserIndex
     */
    omit?: UserIndexOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserIndexInclude<ExtArgs> | null
    /**
     * The data needed to create a UserIndex.
     */
    data: XOR<UserIndexCreateInput, UserIndexUncheckedCreateInput>
  }

  /**
   * UserIndex createMany
   */
  export type UserIndexCreateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to create many UserIndices.
     */
    data: UserIndexCreateManyInput | UserIndexCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * UserIndex createManyAndReturn
   */
  export type UserIndexCreateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the UserIndex
     */
    select?: UserIndexSelectCreateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the UserIndex
     */
    omit?: UserIndexOmit<ExtArgs> | null
    /**
     * The data used to create many UserIndices.
     */
    data: UserIndexCreateManyInput | UserIndexCreateManyInput[]
    skipDuplicates?: boolean
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserIndexIncludeCreateManyAndReturn<ExtArgs> | null
  }

  /**
   * UserIndex update
   */
  export type UserIndexUpdateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the UserIndex
     */
    select?: UserIndexSelect<ExtArgs> | null
    /**
     * Omit specific fields from the UserIndex
     */
    omit?: UserIndexOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserIndexInclude<ExtArgs> | null
    /**
     * The data needed to update a UserIndex.
     */
    data: XOR<UserIndexUpdateInput, UserIndexUncheckedUpdateInput>
    /**
     * Choose, which UserIndex to update.
     */
    where: UserIndexWhereUniqueInput
  }

  /**
   * UserIndex updateMany
   */
  export type UserIndexUpdateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to update UserIndices.
     */
    data: XOR<UserIndexUpdateManyMutationInput, UserIndexUncheckedUpdateManyInput>
    /**
     * Filter which UserIndices to update
     */
    where?: UserIndexWhereInput
    /**
     * Limit how many UserIndices to update.
     */
    limit?: number
  }

  /**
   * UserIndex updateManyAndReturn
   */
  export type UserIndexUpdateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the UserIndex
     */
    select?: UserIndexSelectUpdateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the UserIndex
     */
    omit?: UserIndexOmit<ExtArgs> | null
    /**
     * The data used to update UserIndices.
     */
    data: XOR<UserIndexUpdateManyMutationInput, UserIndexUncheckedUpdateManyInput>
    /**
     * Filter which UserIndices to update
     */
    where?: UserIndexWhereInput
    /**
     * Limit how many UserIndices to update.
     */
    limit?: number
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserIndexIncludeUpdateManyAndReturn<ExtArgs> | null
  }

  /**
   * UserIndex upsert
   */
  export type UserIndexUpsertArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the UserIndex
     */
    select?: UserIndexSelect<ExtArgs> | null
    /**
     * Omit specific fields from the UserIndex
     */
    omit?: UserIndexOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserIndexInclude<ExtArgs> | null
    /**
     * The filter to search for the UserIndex to update in case it exists.
     */
    where: UserIndexWhereUniqueInput
    /**
     * In case the UserIndex found by the `where` argument doesn't exist, create a new UserIndex with this data.
     */
    create: XOR<UserIndexCreateInput, UserIndexUncheckedCreateInput>
    /**
     * In case the UserIndex was found with the provided `where` argument, update it with this data.
     */
    update: XOR<UserIndexUpdateInput, UserIndexUncheckedUpdateInput>
  }

  /**
   * UserIndex delete
   */
  export type UserIndexDeleteArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the UserIndex
     */
    select?: UserIndexSelect<ExtArgs> | null
    /**
     * Omit specific fields from the UserIndex
     */
    omit?: UserIndexOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserIndexInclude<ExtArgs> | null
    /**
     * Filter which UserIndex to delete.
     */
    where: UserIndexWhereUniqueInput
  }

  /**
   * UserIndex deleteMany
   */
  export type UserIndexDeleteManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which UserIndices to delete
     */
    where?: UserIndexWhereInput
    /**
     * Limit how many UserIndices to delete.
     */
    limit?: number
  }

  /**
   * UserIndex without action
   */
  export type UserIndexDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the UserIndex
     */
    select?: UserIndexSelect<ExtArgs> | null
    /**
     * Omit specific fields from the UserIndex
     */
    omit?: UserIndexOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserIndexInclude<ExtArgs> | null
  }


  /**
   * Model OperatorAlias
   */

  export type AggregateOperatorAlias = {
    _count: OperatorAliasCountAggregateOutputType | null
    _min: OperatorAliasMinAggregateOutputType | null
    _max: OperatorAliasMaxAggregateOutputType | null
  }

  export type OperatorAliasMinAggregateOutputType = {
    id: string | null
    username: string | null
    email: string | null
    name: string | null
  }

  export type OperatorAliasMaxAggregateOutputType = {
    id: string | null
    username: string | null
    email: string | null
    name: string | null
  }

  export type OperatorAliasCountAggregateOutputType = {
    id: number
    username: number
    email: number
    name: number
    _all: number
  }


  export type OperatorAliasMinAggregateInputType = {
    id?: true
    username?: true
    email?: true
    name?: true
  }

  export type OperatorAliasMaxAggregateInputType = {
    id?: true
    username?: true
    email?: true
    name?: true
  }

  export type OperatorAliasCountAggregateInputType = {
    id?: true
    username?: true
    email?: true
    name?: true
    _all?: true
  }

  export type OperatorAliasAggregateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which OperatorAlias to aggregate.
     */
    where?: OperatorAliasWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of OperatorAliases to fetch.
     */
    orderBy?: OperatorAliasOrderByWithRelationInput | OperatorAliasOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the start position
     */
    cursor?: OperatorAliasWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` OperatorAliases from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` OperatorAliases.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Count returned OperatorAliases
    **/
    _count?: true | OperatorAliasCountAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the minimum value
    **/
    _min?: OperatorAliasMinAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the maximum value
    **/
    _max?: OperatorAliasMaxAggregateInputType
  }

  export type GetOperatorAliasAggregateType<T extends OperatorAliasAggregateArgs> = {
        [P in keyof T & keyof AggregateOperatorAlias]: P extends '_count' | 'count'
      ? T[P] extends true
        ? number
        : GetScalarType<T[P], AggregateOperatorAlias[P]>
      : GetScalarType<T[P], AggregateOperatorAlias[P]>
  }




  export type OperatorAliasGroupByArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: OperatorAliasWhereInput
    orderBy?: OperatorAliasOrderByWithAggregationInput | OperatorAliasOrderByWithAggregationInput[]
    by: OperatorAliasScalarFieldEnum[] | OperatorAliasScalarFieldEnum
    having?: OperatorAliasScalarWhereWithAggregatesInput
    take?: number
    skip?: number
    _count?: OperatorAliasCountAggregateInputType | true
    _min?: OperatorAliasMinAggregateInputType
    _max?: OperatorAliasMaxAggregateInputType
  }

  export type OperatorAliasGroupByOutputType = {
    id: string
    username: string
    email: string
    name: string | null
    _count: OperatorAliasCountAggregateOutputType | null
    _min: OperatorAliasMinAggregateOutputType | null
    _max: OperatorAliasMaxAggregateOutputType | null
  }

  type GetOperatorAliasGroupByPayload<T extends OperatorAliasGroupByArgs> = Prisma.PrismaPromise<
    Array<
      PickEnumerable<OperatorAliasGroupByOutputType, T['by']> &
        {
          [P in ((keyof T) & (keyof OperatorAliasGroupByOutputType))]: P extends '_count'
            ? T[P] extends boolean
              ? number
              : GetScalarType<T[P], OperatorAliasGroupByOutputType[P]>
            : GetScalarType<T[P], OperatorAliasGroupByOutputType[P]>
        }
      >
    >


  export type OperatorAliasSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    username?: boolean
    email?: boolean
    name?: boolean
  }, ExtArgs["result"]["operatorAlias"]>

  export type OperatorAliasSelectCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    username?: boolean
    email?: boolean
    name?: boolean
  }, ExtArgs["result"]["operatorAlias"]>

  export type OperatorAliasSelectUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    username?: boolean
    email?: boolean
    name?: boolean
  }, ExtArgs["result"]["operatorAlias"]>

  export type OperatorAliasSelectScalar = {
    id?: boolean
    username?: boolean
    email?: boolean
    name?: boolean
  }

  export type OperatorAliasOmit<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetOmit<"id" | "username" | "email" | "name", ExtArgs["result"]["operatorAlias"]>

  export type $OperatorAliasPayload<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    name: "OperatorAlias"
    objects: {}
    scalars: $Extensions.GetPayloadResult<{
      id: string
      username: string
      email: string
      name: string | null
    }, ExtArgs["result"]["operatorAlias"]>
    composites: {}
  }

  type OperatorAliasGetPayload<S extends boolean | null | undefined | OperatorAliasDefaultArgs> = $Result.GetResult<Prisma.$OperatorAliasPayload, S>

  type OperatorAliasCountArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> =
    Omit<OperatorAliasFindManyArgs, 'select' | 'include' | 'distinct' | 'omit'> & {
      select?: OperatorAliasCountAggregateInputType | true
    }

  export interface OperatorAliasDelegate<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> {
    [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['model']['OperatorAlias'], meta: { name: 'OperatorAlias' } }
    /**
     * Find zero or one OperatorAlias that matches the filter.
     * @param {OperatorAliasFindUniqueArgs} args - Arguments to find a OperatorAlias
     * @example
     * // Get one OperatorAlias
     * const operatorAlias = await prisma.operatorAlias.findUnique({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUnique<T extends OperatorAliasFindUniqueArgs>(args: SelectSubset<T, OperatorAliasFindUniqueArgs<ExtArgs>>): Prisma__OperatorAliasClient<$Result.GetResult<Prisma.$OperatorAliasPayload<ExtArgs>, T, "findUnique", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find one OperatorAlias that matches the filter or throw an error with `error.code='P2025'`
     * if no matches were found.
     * @param {OperatorAliasFindUniqueOrThrowArgs} args - Arguments to find a OperatorAlias
     * @example
     * // Get one OperatorAlias
     * const operatorAlias = await prisma.operatorAlias.findUniqueOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUniqueOrThrow<T extends OperatorAliasFindUniqueOrThrowArgs>(args: SelectSubset<T, OperatorAliasFindUniqueOrThrowArgs<ExtArgs>>): Prisma__OperatorAliasClient<$Result.GetResult<Prisma.$OperatorAliasPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first OperatorAlias that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {OperatorAliasFindFirstArgs} args - Arguments to find a OperatorAlias
     * @example
     * // Get one OperatorAlias
     * const operatorAlias = await prisma.operatorAlias.findFirst({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirst<T extends OperatorAliasFindFirstArgs>(args?: SelectSubset<T, OperatorAliasFindFirstArgs<ExtArgs>>): Prisma__OperatorAliasClient<$Result.GetResult<Prisma.$OperatorAliasPayload<ExtArgs>, T, "findFirst", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first OperatorAlias that matches the filter or
     * throw `PrismaKnownClientError` with `P2025` code if no matches were found.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {OperatorAliasFindFirstOrThrowArgs} args - Arguments to find a OperatorAlias
     * @example
     * // Get one OperatorAlias
     * const operatorAlias = await prisma.operatorAlias.findFirstOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirstOrThrow<T extends OperatorAliasFindFirstOrThrowArgs>(args?: SelectSubset<T, OperatorAliasFindFirstOrThrowArgs<ExtArgs>>): Prisma__OperatorAliasClient<$Result.GetResult<Prisma.$OperatorAliasPayload<ExtArgs>, T, "findFirstOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find zero or more OperatorAliases that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {OperatorAliasFindManyArgs} args - Arguments to filter and select certain fields only.
     * @example
     * // Get all OperatorAliases
     * const operatorAliases = await prisma.operatorAlias.findMany()
     * 
     * // Get first 10 OperatorAliases
     * const operatorAliases = await prisma.operatorAlias.findMany({ take: 10 })
     * 
     * // Only select the `id`
     * const operatorAliasWithIdOnly = await prisma.operatorAlias.findMany({ select: { id: true } })
     * 
     */
    findMany<T extends OperatorAliasFindManyArgs>(args?: SelectSubset<T, OperatorAliasFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$OperatorAliasPayload<ExtArgs>, T, "findMany", GlobalOmitOptions>>

    /**
     * Create a OperatorAlias.
     * @param {OperatorAliasCreateArgs} args - Arguments to create a OperatorAlias.
     * @example
     * // Create one OperatorAlias
     * const OperatorAlias = await prisma.operatorAlias.create({
     *   data: {
     *     // ... data to create a OperatorAlias
     *   }
     * })
     * 
     */
    create<T extends OperatorAliasCreateArgs>(args: SelectSubset<T, OperatorAliasCreateArgs<ExtArgs>>): Prisma__OperatorAliasClient<$Result.GetResult<Prisma.$OperatorAliasPayload<ExtArgs>, T, "create", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Create many OperatorAliases.
     * @param {OperatorAliasCreateManyArgs} args - Arguments to create many OperatorAliases.
     * @example
     * // Create many OperatorAliases
     * const operatorAlias = await prisma.operatorAlias.createMany({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     *     
     */
    createMany<T extends OperatorAliasCreateManyArgs>(args?: SelectSubset<T, OperatorAliasCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create many OperatorAliases and returns the data saved in the database.
     * @param {OperatorAliasCreateManyAndReturnArgs} args - Arguments to create many OperatorAliases.
     * @example
     * // Create many OperatorAliases
     * const operatorAlias = await prisma.operatorAlias.createManyAndReturn({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Create many OperatorAliases and only return the `id`
     * const operatorAliasWithIdOnly = await prisma.operatorAlias.createManyAndReturn({
     *   select: { id: true },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    createManyAndReturn<T extends OperatorAliasCreateManyAndReturnArgs>(args?: SelectSubset<T, OperatorAliasCreateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$OperatorAliasPayload<ExtArgs>, T, "createManyAndReturn", GlobalOmitOptions>>

    /**
     * Delete a OperatorAlias.
     * @param {OperatorAliasDeleteArgs} args - Arguments to delete one OperatorAlias.
     * @example
     * // Delete one OperatorAlias
     * const OperatorAlias = await prisma.operatorAlias.delete({
     *   where: {
     *     // ... filter to delete one OperatorAlias
     *   }
     * })
     * 
     */
    delete<T extends OperatorAliasDeleteArgs>(args: SelectSubset<T, OperatorAliasDeleteArgs<ExtArgs>>): Prisma__OperatorAliasClient<$Result.GetResult<Prisma.$OperatorAliasPayload<ExtArgs>, T, "delete", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Update one OperatorAlias.
     * @param {OperatorAliasUpdateArgs} args - Arguments to update one OperatorAlias.
     * @example
     * // Update one OperatorAlias
     * const operatorAlias = await prisma.operatorAlias.update({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    update<T extends OperatorAliasUpdateArgs>(args: SelectSubset<T, OperatorAliasUpdateArgs<ExtArgs>>): Prisma__OperatorAliasClient<$Result.GetResult<Prisma.$OperatorAliasPayload<ExtArgs>, T, "update", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Delete zero or more OperatorAliases.
     * @param {OperatorAliasDeleteManyArgs} args - Arguments to filter OperatorAliases to delete.
     * @example
     * // Delete a few OperatorAliases
     * const { count } = await prisma.operatorAlias.deleteMany({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     * 
     */
    deleteMany<T extends OperatorAliasDeleteManyArgs>(args?: SelectSubset<T, OperatorAliasDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more OperatorAliases.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {OperatorAliasUpdateManyArgs} args - Arguments to update one or more rows.
     * @example
     * // Update many OperatorAliases
     * const operatorAlias = await prisma.operatorAlias.updateMany({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    updateMany<T extends OperatorAliasUpdateManyArgs>(args: SelectSubset<T, OperatorAliasUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more OperatorAliases and returns the data updated in the database.
     * @param {OperatorAliasUpdateManyAndReturnArgs} args - Arguments to update many OperatorAliases.
     * @example
     * // Update many OperatorAliases
     * const operatorAlias = await prisma.operatorAlias.updateManyAndReturn({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Update zero or more OperatorAliases and only return the `id`
     * const operatorAliasWithIdOnly = await prisma.operatorAlias.updateManyAndReturn({
     *   select: { id: true },
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    updateManyAndReturn<T extends OperatorAliasUpdateManyAndReturnArgs>(args: SelectSubset<T, OperatorAliasUpdateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$OperatorAliasPayload<ExtArgs>, T, "updateManyAndReturn", GlobalOmitOptions>>

    /**
     * Create or update one OperatorAlias.
     * @param {OperatorAliasUpsertArgs} args - Arguments to update or create a OperatorAlias.
     * @example
     * // Update or create a OperatorAlias
     * const operatorAlias = await prisma.operatorAlias.upsert({
     *   create: {
     *     // ... data to create a OperatorAlias
     *   },
     *   update: {
     *     // ... in case it already exists, update
     *   },
     *   where: {
     *     // ... the filter for the OperatorAlias we want to update
     *   }
     * })
     */
    upsert<T extends OperatorAliasUpsertArgs>(args: SelectSubset<T, OperatorAliasUpsertArgs<ExtArgs>>): Prisma__OperatorAliasClient<$Result.GetResult<Prisma.$OperatorAliasPayload<ExtArgs>, T, "upsert", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>


    /**
     * Count the number of OperatorAliases.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {OperatorAliasCountArgs} args - Arguments to filter OperatorAliases to count.
     * @example
     * // Count the number of OperatorAliases
     * const count = await prisma.operatorAlias.count({
     *   where: {
     *     // ... the filter for the OperatorAliases we want to count
     *   }
     * })
    **/
    count<T extends OperatorAliasCountArgs>(
      args?: Subset<T, OperatorAliasCountArgs>,
    ): Prisma.PrismaPromise<
      T extends $Utils.Record<'select', any>
        ? T['select'] extends true
          ? number
          : GetScalarType<T['select'], OperatorAliasCountAggregateOutputType>
        : number
    >

    /**
     * Allows you to perform aggregations operations on a OperatorAlias.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {OperatorAliasAggregateArgs} args - Select which aggregations you would like to apply and on what fields.
     * @example
     * // Ordered by age ascending
     * // Where email contains prisma.io
     * // Limited to the 10 users
     * const aggregations = await prisma.user.aggregate({
     *   _avg: {
     *     age: true,
     *   },
     *   where: {
     *     email: {
     *       contains: "prisma.io",
     *     },
     *   },
     *   orderBy: {
     *     age: "asc",
     *   },
     *   take: 10,
     * })
    **/
    aggregate<T extends OperatorAliasAggregateArgs>(args: Subset<T, OperatorAliasAggregateArgs>): Prisma.PrismaPromise<GetOperatorAliasAggregateType<T>>

    /**
     * Group by OperatorAlias.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {OperatorAliasGroupByArgs} args - Group by arguments.
     * @example
     * // Group by city, order by createdAt, get count
     * const result = await prisma.user.groupBy({
     *   by: ['city', 'createdAt'],
     *   orderBy: {
     *     createdAt: true
     *   },
     *   _count: {
     *     _all: true
     *   },
     * })
     * 
    **/
    groupBy<
      T extends OperatorAliasGroupByArgs,
      HasSelectOrTake extends Or<
        Extends<'skip', Keys<T>>,
        Extends<'take', Keys<T>>
      >,
      OrderByArg extends True extends HasSelectOrTake
        ? { orderBy: OperatorAliasGroupByArgs['orderBy'] }
        : { orderBy?: OperatorAliasGroupByArgs['orderBy'] },
      OrderFields extends ExcludeUnderscoreKeys<Keys<MaybeTupleToUnion<T['orderBy']>>>,
      ByFields extends MaybeTupleToUnion<T['by']>,
      ByValid extends Has<ByFields, OrderFields>,
      HavingFields extends GetHavingFields<T['having']>,
      HavingValid extends Has<ByFields, HavingFields>,
      ByEmpty extends T['by'] extends never[] ? True : False,
      InputErrors extends ByEmpty extends True
      ? `Error: "by" must not be empty.`
      : HavingValid extends False
      ? {
          [P in HavingFields]: P extends ByFields
            ? never
            : P extends string
            ? `Error: Field "${P}" used in "having" needs to be provided in "by".`
            : [
                Error,
                'Field ',
                P,
                ` in "having" needs to be provided in "by"`,
              ]
        }[HavingFields]
      : 'take' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "take", you also need to provide "orderBy"'
      : 'skip' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "skip", you also need to provide "orderBy"'
      : ByValid extends True
      ? {}
      : {
          [P in OrderFields]: P extends ByFields
            ? never
            : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
        }[OrderFields]
    >(args: SubsetIntersection<T, OperatorAliasGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetOperatorAliasGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>
  /**
   * Fields of the OperatorAlias model
   */
  readonly fields: OperatorAliasFieldRefs;
  }

  /**
   * The delegate class that acts as a "Promise-like" for OperatorAlias.
   * Why is this prefixed with `Prisma__`?
   * Because we want to prevent naming conflicts as mentioned in
   * https://github.com/prisma/prisma-client-js/issues/707
   */
  export interface Prisma__OperatorAliasClient<T, Null = never, ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise"
    /**
     * Attaches callbacks for the resolution and/or rejection of the Promise.
     * @param onfulfilled The callback to execute when the Promise is resolved.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of which ever callback is executed.
     */
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): $Utils.JsPromise<TResult1 | TResult2>
    /**
     * Attaches a callback for only the rejection of the Promise.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of the callback.
     */
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): $Utils.JsPromise<T | TResult>
    /**
     * Attaches a callback that is invoked when the Promise is settled (fulfilled or rejected). The
     * resolved value cannot be modified from the callback.
     * @param onfinally The callback to execute when the Promise is settled (fulfilled or rejected).
     * @returns A Promise for the completion of the callback.
     */
    finally(onfinally?: (() => void) | undefined | null): $Utils.JsPromise<T>
  }




  /**
   * Fields of the OperatorAlias model
   */
  interface OperatorAliasFieldRefs {
    readonly id: FieldRef<"OperatorAlias", 'String'>
    readonly username: FieldRef<"OperatorAlias", 'String'>
    readonly email: FieldRef<"OperatorAlias", 'String'>
    readonly name: FieldRef<"OperatorAlias", 'String'>
  }
    

  // Custom InputTypes
  /**
   * OperatorAlias findUnique
   */
  export type OperatorAliasFindUniqueArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the OperatorAlias
     */
    select?: OperatorAliasSelect<ExtArgs> | null
    /**
     * Omit specific fields from the OperatorAlias
     */
    omit?: OperatorAliasOmit<ExtArgs> | null
    /**
     * Filter, which OperatorAlias to fetch.
     */
    where: OperatorAliasWhereUniqueInput
  }

  /**
   * OperatorAlias findUniqueOrThrow
   */
  export type OperatorAliasFindUniqueOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the OperatorAlias
     */
    select?: OperatorAliasSelect<ExtArgs> | null
    /**
     * Omit specific fields from the OperatorAlias
     */
    omit?: OperatorAliasOmit<ExtArgs> | null
    /**
     * Filter, which OperatorAlias to fetch.
     */
    where: OperatorAliasWhereUniqueInput
  }

  /**
   * OperatorAlias findFirst
   */
  export type OperatorAliasFindFirstArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the OperatorAlias
     */
    select?: OperatorAliasSelect<ExtArgs> | null
    /**
     * Omit specific fields from the OperatorAlias
     */
    omit?: OperatorAliasOmit<ExtArgs> | null
    /**
     * Filter, which OperatorAlias to fetch.
     */
    where?: OperatorAliasWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of OperatorAliases to fetch.
     */
    orderBy?: OperatorAliasOrderByWithRelationInput | OperatorAliasOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for OperatorAliases.
     */
    cursor?: OperatorAliasWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` OperatorAliases from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` OperatorAliases.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of OperatorAliases.
     */
    distinct?: OperatorAliasScalarFieldEnum | OperatorAliasScalarFieldEnum[]
  }

  /**
   * OperatorAlias findFirstOrThrow
   */
  export type OperatorAliasFindFirstOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the OperatorAlias
     */
    select?: OperatorAliasSelect<ExtArgs> | null
    /**
     * Omit specific fields from the OperatorAlias
     */
    omit?: OperatorAliasOmit<ExtArgs> | null
    /**
     * Filter, which OperatorAlias to fetch.
     */
    where?: OperatorAliasWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of OperatorAliases to fetch.
     */
    orderBy?: OperatorAliasOrderByWithRelationInput | OperatorAliasOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for OperatorAliases.
     */
    cursor?: OperatorAliasWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` OperatorAliases from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` OperatorAliases.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of OperatorAliases.
     */
    distinct?: OperatorAliasScalarFieldEnum | OperatorAliasScalarFieldEnum[]
  }

  /**
   * OperatorAlias findMany
   */
  export type OperatorAliasFindManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the OperatorAlias
     */
    select?: OperatorAliasSelect<ExtArgs> | null
    /**
     * Omit specific fields from the OperatorAlias
     */
    omit?: OperatorAliasOmit<ExtArgs> | null
    /**
     * Filter, which OperatorAliases to fetch.
     */
    where?: OperatorAliasWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of OperatorAliases to fetch.
     */
    orderBy?: OperatorAliasOrderByWithRelationInput | OperatorAliasOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for listing OperatorAliases.
     */
    cursor?: OperatorAliasWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` OperatorAliases from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` OperatorAliases.
     */
    skip?: number
    distinct?: OperatorAliasScalarFieldEnum | OperatorAliasScalarFieldEnum[]
  }

  /**
   * OperatorAlias create
   */
  export type OperatorAliasCreateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the OperatorAlias
     */
    select?: OperatorAliasSelect<ExtArgs> | null
    /**
     * Omit specific fields from the OperatorAlias
     */
    omit?: OperatorAliasOmit<ExtArgs> | null
    /**
     * The data needed to create a OperatorAlias.
     */
    data: XOR<OperatorAliasCreateInput, OperatorAliasUncheckedCreateInput>
  }

  /**
   * OperatorAlias createMany
   */
  export type OperatorAliasCreateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to create many OperatorAliases.
     */
    data: OperatorAliasCreateManyInput | OperatorAliasCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * OperatorAlias createManyAndReturn
   */
  export type OperatorAliasCreateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the OperatorAlias
     */
    select?: OperatorAliasSelectCreateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the OperatorAlias
     */
    omit?: OperatorAliasOmit<ExtArgs> | null
    /**
     * The data used to create many OperatorAliases.
     */
    data: OperatorAliasCreateManyInput | OperatorAliasCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * OperatorAlias update
   */
  export type OperatorAliasUpdateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the OperatorAlias
     */
    select?: OperatorAliasSelect<ExtArgs> | null
    /**
     * Omit specific fields from the OperatorAlias
     */
    omit?: OperatorAliasOmit<ExtArgs> | null
    /**
     * The data needed to update a OperatorAlias.
     */
    data: XOR<OperatorAliasUpdateInput, OperatorAliasUncheckedUpdateInput>
    /**
     * Choose, which OperatorAlias to update.
     */
    where: OperatorAliasWhereUniqueInput
  }

  /**
   * OperatorAlias updateMany
   */
  export type OperatorAliasUpdateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to update OperatorAliases.
     */
    data: XOR<OperatorAliasUpdateManyMutationInput, OperatorAliasUncheckedUpdateManyInput>
    /**
     * Filter which OperatorAliases to update
     */
    where?: OperatorAliasWhereInput
    /**
     * Limit how many OperatorAliases to update.
     */
    limit?: number
  }

  /**
   * OperatorAlias updateManyAndReturn
   */
  export type OperatorAliasUpdateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the OperatorAlias
     */
    select?: OperatorAliasSelectUpdateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the OperatorAlias
     */
    omit?: OperatorAliasOmit<ExtArgs> | null
    /**
     * The data used to update OperatorAliases.
     */
    data: XOR<OperatorAliasUpdateManyMutationInput, OperatorAliasUncheckedUpdateManyInput>
    /**
     * Filter which OperatorAliases to update
     */
    where?: OperatorAliasWhereInput
    /**
     * Limit how many OperatorAliases to update.
     */
    limit?: number
  }

  /**
   * OperatorAlias upsert
   */
  export type OperatorAliasUpsertArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the OperatorAlias
     */
    select?: OperatorAliasSelect<ExtArgs> | null
    /**
     * Omit specific fields from the OperatorAlias
     */
    omit?: OperatorAliasOmit<ExtArgs> | null
    /**
     * The filter to search for the OperatorAlias to update in case it exists.
     */
    where: OperatorAliasWhereUniqueInput
    /**
     * In case the OperatorAlias found by the `where` argument doesn't exist, create a new OperatorAlias with this data.
     */
    create: XOR<OperatorAliasCreateInput, OperatorAliasUncheckedCreateInput>
    /**
     * In case the OperatorAlias was found with the provided `where` argument, update it with this data.
     */
    update: XOR<OperatorAliasUpdateInput, OperatorAliasUncheckedUpdateInput>
  }

  /**
   * OperatorAlias delete
   */
  export type OperatorAliasDeleteArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the OperatorAlias
     */
    select?: OperatorAliasSelect<ExtArgs> | null
    /**
     * Omit specific fields from the OperatorAlias
     */
    omit?: OperatorAliasOmit<ExtArgs> | null
    /**
     * Filter which OperatorAlias to delete.
     */
    where: OperatorAliasWhereUniqueInput
  }

  /**
   * OperatorAlias deleteMany
   */
  export type OperatorAliasDeleteManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which OperatorAliases to delete
     */
    where?: OperatorAliasWhereInput
    /**
     * Limit how many OperatorAliases to delete.
     */
    limit?: number
  }

  /**
   * OperatorAlias without action
   */
  export type OperatorAliasDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the OperatorAlias
     */
    select?: OperatorAliasSelect<ExtArgs> | null
    /**
     * Omit specific fields from the OperatorAlias
     */
    omit?: OperatorAliasOmit<ExtArgs> | null
  }


  /**
   * Enums
   */

  export const TransactionIsolationLevel: {
    ReadUncommitted: 'ReadUncommitted',
    ReadCommitted: 'ReadCommitted',
    RepeatableRead: 'RepeatableRead',
    Serializable: 'Serializable'
  };

  export type TransactionIsolationLevel = (typeof TransactionIsolationLevel)[keyof typeof TransactionIsolationLevel]


  export const PlanScalarFieldEnum: {
    id: 'id',
    code: 'code',
    name: 'name',
    description: 'description',
    pricePerStudentPerTermCents: 'pricePerStudentPerTermCents',
    moduleCodes: 'moduleCodes',
    maxStudents: 'maxStudents',
    trialDays: 'trialDays',
    features: 'features',
    active: 'active',
    sortOrder: 'sortOrder',
    createdAt: 'createdAt',
    updatedAt: 'updatedAt'
  };

  export type PlanScalarFieldEnum = (typeof PlanScalarFieldEnum)[keyof typeof PlanScalarFieldEnum]


  export const TenantScalarFieldEnum: {
    id: 'id',
    slug: 'slug',
    name: 'name',
    dbName: 'dbName',
    kind: 'kind',
    status: 'status',
    planCode: 'planCode',
    adminName: 'adminName',
    adminEmail: 'adminEmail',
    adminPhone: 'adminPhone',
    town: 'town',
    region: 'region',
    trialStart: 'trialStart',
    trialEnd: 'trialEnd',
    createdAt: 'createdAt',
    updatedAt: 'updatedAt'
  };

  export type TenantScalarFieldEnum = (typeof TenantScalarFieldEnum)[keyof typeof TenantScalarFieldEnum]


  export const TenantInvoiceScalarFieldEnum: {
    id: 'id',
    number: 'number',
    tenantId: 'tenantId',
    planCode: 'planCode',
    termLabel: 'termLabel',
    studentCount: 'studentCount',
    amountCents: 'amountCents',
    status: 'status',
    dueAt: 'dueAt',
    paidAt: 'paidAt',
    note: 'note',
    createdAt: 'createdAt'
  };

  export type TenantInvoiceScalarFieldEnum = (typeof TenantInvoiceScalarFieldEnum)[keyof typeof TenantInvoiceScalarFieldEnum]


  export const TenantPaymentScalarFieldEnum: {
    id: 'id',
    invoiceId: 'invoiceId',
    amountCents: 'amountCents',
    channel: 'channel',
    reference: 'reference',
    recordedBy: 'recordedBy',
    recordedAt: 'recordedAt'
  };

  export type TenantPaymentScalarFieldEnum = (typeof TenantPaymentScalarFieldEnum)[keyof typeof TenantPaymentScalarFieldEnum]


  export const UserIndexScalarFieldEnum: {
    id: 'id',
    email: 'email',
    tenantId: 'tenantId',
    userId: 'userId',
    role: 'role',
    createdAt: 'createdAt'
  };

  export type UserIndexScalarFieldEnum = (typeof UserIndexScalarFieldEnum)[keyof typeof UserIndexScalarFieldEnum]


  export const OperatorAliasScalarFieldEnum: {
    id: 'id',
    username: 'username',
    email: 'email',
    name: 'name'
  };

  export type OperatorAliasScalarFieldEnum = (typeof OperatorAliasScalarFieldEnum)[keyof typeof OperatorAliasScalarFieldEnum]


  export const SortOrder: {
    asc: 'asc',
    desc: 'desc'
  };

  export type SortOrder = (typeof SortOrder)[keyof typeof SortOrder]


  export const QueryMode: {
    default: 'default',
    insensitive: 'insensitive'
  };

  export type QueryMode = (typeof QueryMode)[keyof typeof QueryMode]


  export const NullsOrder: {
    first: 'first',
    last: 'last'
  };

  export type NullsOrder = (typeof NullsOrder)[keyof typeof NullsOrder]


  /**
   * Field references
   */


  /**
   * Reference to a field of type 'String'
   */
  export type StringFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'String'>
    


  /**
   * Reference to a field of type 'String[]'
   */
  export type ListStringFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'String[]'>
    


  /**
   * Reference to a field of type 'Int'
   */
  export type IntFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'Int'>
    


  /**
   * Reference to a field of type 'Int[]'
   */
  export type ListIntFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'Int[]'>
    


  /**
   * Reference to a field of type 'Boolean'
   */
  export type BooleanFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'Boolean'>
    


  /**
   * Reference to a field of type 'DateTime'
   */
  export type DateTimeFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'DateTime'>
    


  /**
   * Reference to a field of type 'DateTime[]'
   */
  export type ListDateTimeFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'DateTime[]'>
    


  /**
   * Reference to a field of type 'Float'
   */
  export type FloatFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'Float'>
    


  /**
   * Reference to a field of type 'Float[]'
   */
  export type ListFloatFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'Float[]'>
    
  /**
   * Deep Input Types
   */


  export type PlanWhereInput = {
    AND?: PlanWhereInput | PlanWhereInput[]
    OR?: PlanWhereInput[]
    NOT?: PlanWhereInput | PlanWhereInput[]
    id?: StringFilter<"Plan"> | string
    code?: StringFilter<"Plan"> | string
    name?: StringFilter<"Plan"> | string
    description?: StringFilter<"Plan"> | string
    pricePerStudentPerTermCents?: IntFilter<"Plan"> | number
    moduleCodes?: StringFilter<"Plan"> | string
    maxStudents?: IntNullableFilter<"Plan"> | number | null
    trialDays?: IntFilter<"Plan"> | number
    features?: StringFilter<"Plan"> | string
    active?: BoolFilter<"Plan"> | boolean
    sortOrder?: IntFilter<"Plan"> | number
    createdAt?: DateTimeFilter<"Plan"> | Date | string
    updatedAt?: DateTimeFilter<"Plan"> | Date | string
  }

  export type PlanOrderByWithRelationInput = {
    id?: SortOrder
    code?: SortOrder
    name?: SortOrder
    description?: SortOrder
    pricePerStudentPerTermCents?: SortOrder
    moduleCodes?: SortOrder
    maxStudents?: SortOrderInput | SortOrder
    trialDays?: SortOrder
    features?: SortOrder
    active?: SortOrder
    sortOrder?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type PlanWhereUniqueInput = Prisma.AtLeast<{
    id?: string
    code?: string
    AND?: PlanWhereInput | PlanWhereInput[]
    OR?: PlanWhereInput[]
    NOT?: PlanWhereInput | PlanWhereInput[]
    name?: StringFilter<"Plan"> | string
    description?: StringFilter<"Plan"> | string
    pricePerStudentPerTermCents?: IntFilter<"Plan"> | number
    moduleCodes?: StringFilter<"Plan"> | string
    maxStudents?: IntNullableFilter<"Plan"> | number | null
    trialDays?: IntFilter<"Plan"> | number
    features?: StringFilter<"Plan"> | string
    active?: BoolFilter<"Plan"> | boolean
    sortOrder?: IntFilter<"Plan"> | number
    createdAt?: DateTimeFilter<"Plan"> | Date | string
    updatedAt?: DateTimeFilter<"Plan"> | Date | string
  }, "id" | "code">

  export type PlanOrderByWithAggregationInput = {
    id?: SortOrder
    code?: SortOrder
    name?: SortOrder
    description?: SortOrder
    pricePerStudentPerTermCents?: SortOrder
    moduleCodes?: SortOrder
    maxStudents?: SortOrderInput | SortOrder
    trialDays?: SortOrder
    features?: SortOrder
    active?: SortOrder
    sortOrder?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
    _count?: PlanCountOrderByAggregateInput
    _avg?: PlanAvgOrderByAggregateInput
    _max?: PlanMaxOrderByAggregateInput
    _min?: PlanMinOrderByAggregateInput
    _sum?: PlanSumOrderByAggregateInput
  }

  export type PlanScalarWhereWithAggregatesInput = {
    AND?: PlanScalarWhereWithAggregatesInput | PlanScalarWhereWithAggregatesInput[]
    OR?: PlanScalarWhereWithAggregatesInput[]
    NOT?: PlanScalarWhereWithAggregatesInput | PlanScalarWhereWithAggregatesInput[]
    id?: StringWithAggregatesFilter<"Plan"> | string
    code?: StringWithAggregatesFilter<"Plan"> | string
    name?: StringWithAggregatesFilter<"Plan"> | string
    description?: StringWithAggregatesFilter<"Plan"> | string
    pricePerStudentPerTermCents?: IntWithAggregatesFilter<"Plan"> | number
    moduleCodes?: StringWithAggregatesFilter<"Plan"> | string
    maxStudents?: IntNullableWithAggregatesFilter<"Plan"> | number | null
    trialDays?: IntWithAggregatesFilter<"Plan"> | number
    features?: StringWithAggregatesFilter<"Plan"> | string
    active?: BoolWithAggregatesFilter<"Plan"> | boolean
    sortOrder?: IntWithAggregatesFilter<"Plan"> | number
    createdAt?: DateTimeWithAggregatesFilter<"Plan"> | Date | string
    updatedAt?: DateTimeWithAggregatesFilter<"Plan"> | Date | string
  }

  export type TenantWhereInput = {
    AND?: TenantWhereInput | TenantWhereInput[]
    OR?: TenantWhereInput[]
    NOT?: TenantWhereInput | TenantWhereInput[]
    id?: StringFilter<"Tenant"> | string
    slug?: StringFilter<"Tenant"> | string
    name?: StringFilter<"Tenant"> | string
    dbName?: StringFilter<"Tenant"> | string
    kind?: StringFilter<"Tenant"> | string
    status?: StringFilter<"Tenant"> | string
    planCode?: StringFilter<"Tenant"> | string
    adminName?: StringFilter<"Tenant"> | string
    adminEmail?: StringFilter<"Tenant"> | string
    adminPhone?: StringNullableFilter<"Tenant"> | string | null
    town?: StringNullableFilter<"Tenant"> | string | null
    region?: StringNullableFilter<"Tenant"> | string | null
    trialStart?: DateTimeNullableFilter<"Tenant"> | Date | string | null
    trialEnd?: DateTimeNullableFilter<"Tenant"> | Date | string | null
    createdAt?: DateTimeFilter<"Tenant"> | Date | string
    updatedAt?: DateTimeFilter<"Tenant"> | Date | string
    indexEntries?: UserIndexListRelationFilter
    invoices?: TenantInvoiceListRelationFilter
  }

  export type TenantOrderByWithRelationInput = {
    id?: SortOrder
    slug?: SortOrder
    name?: SortOrder
    dbName?: SortOrder
    kind?: SortOrder
    status?: SortOrder
    planCode?: SortOrder
    adminName?: SortOrder
    adminEmail?: SortOrder
    adminPhone?: SortOrderInput | SortOrder
    town?: SortOrderInput | SortOrder
    region?: SortOrderInput | SortOrder
    trialStart?: SortOrderInput | SortOrder
    trialEnd?: SortOrderInput | SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
    indexEntries?: UserIndexOrderByRelationAggregateInput
    invoices?: TenantInvoiceOrderByRelationAggregateInput
  }

  export type TenantWhereUniqueInput = Prisma.AtLeast<{
    id?: string
    slug?: string
    dbName?: string
    AND?: TenantWhereInput | TenantWhereInput[]
    OR?: TenantWhereInput[]
    NOT?: TenantWhereInput | TenantWhereInput[]
    name?: StringFilter<"Tenant"> | string
    kind?: StringFilter<"Tenant"> | string
    status?: StringFilter<"Tenant"> | string
    planCode?: StringFilter<"Tenant"> | string
    adminName?: StringFilter<"Tenant"> | string
    adminEmail?: StringFilter<"Tenant"> | string
    adminPhone?: StringNullableFilter<"Tenant"> | string | null
    town?: StringNullableFilter<"Tenant"> | string | null
    region?: StringNullableFilter<"Tenant"> | string | null
    trialStart?: DateTimeNullableFilter<"Tenant"> | Date | string | null
    trialEnd?: DateTimeNullableFilter<"Tenant"> | Date | string | null
    createdAt?: DateTimeFilter<"Tenant"> | Date | string
    updatedAt?: DateTimeFilter<"Tenant"> | Date | string
    indexEntries?: UserIndexListRelationFilter
    invoices?: TenantInvoiceListRelationFilter
  }, "id" | "slug" | "dbName">

  export type TenantOrderByWithAggregationInput = {
    id?: SortOrder
    slug?: SortOrder
    name?: SortOrder
    dbName?: SortOrder
    kind?: SortOrder
    status?: SortOrder
    planCode?: SortOrder
    adminName?: SortOrder
    adminEmail?: SortOrder
    adminPhone?: SortOrderInput | SortOrder
    town?: SortOrderInput | SortOrder
    region?: SortOrderInput | SortOrder
    trialStart?: SortOrderInput | SortOrder
    trialEnd?: SortOrderInput | SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
    _count?: TenantCountOrderByAggregateInput
    _max?: TenantMaxOrderByAggregateInput
    _min?: TenantMinOrderByAggregateInput
  }

  export type TenantScalarWhereWithAggregatesInput = {
    AND?: TenantScalarWhereWithAggregatesInput | TenantScalarWhereWithAggregatesInput[]
    OR?: TenantScalarWhereWithAggregatesInput[]
    NOT?: TenantScalarWhereWithAggregatesInput | TenantScalarWhereWithAggregatesInput[]
    id?: StringWithAggregatesFilter<"Tenant"> | string
    slug?: StringWithAggregatesFilter<"Tenant"> | string
    name?: StringWithAggregatesFilter<"Tenant"> | string
    dbName?: StringWithAggregatesFilter<"Tenant"> | string
    kind?: StringWithAggregatesFilter<"Tenant"> | string
    status?: StringWithAggregatesFilter<"Tenant"> | string
    planCode?: StringWithAggregatesFilter<"Tenant"> | string
    adminName?: StringWithAggregatesFilter<"Tenant"> | string
    adminEmail?: StringWithAggregatesFilter<"Tenant"> | string
    adminPhone?: StringNullableWithAggregatesFilter<"Tenant"> | string | null
    town?: StringNullableWithAggregatesFilter<"Tenant"> | string | null
    region?: StringNullableWithAggregatesFilter<"Tenant"> | string | null
    trialStart?: DateTimeNullableWithAggregatesFilter<"Tenant"> | Date | string | null
    trialEnd?: DateTimeNullableWithAggregatesFilter<"Tenant"> | Date | string | null
    createdAt?: DateTimeWithAggregatesFilter<"Tenant"> | Date | string
    updatedAt?: DateTimeWithAggregatesFilter<"Tenant"> | Date | string
  }

  export type TenantInvoiceWhereInput = {
    AND?: TenantInvoiceWhereInput | TenantInvoiceWhereInput[]
    OR?: TenantInvoiceWhereInput[]
    NOT?: TenantInvoiceWhereInput | TenantInvoiceWhereInput[]
    id?: StringFilter<"TenantInvoice"> | string
    number?: StringFilter<"TenantInvoice"> | string
    tenantId?: StringFilter<"TenantInvoice"> | string
    planCode?: StringFilter<"TenantInvoice"> | string
    termLabel?: StringFilter<"TenantInvoice"> | string
    studentCount?: IntFilter<"TenantInvoice"> | number
    amountCents?: IntFilter<"TenantInvoice"> | number
    status?: StringFilter<"TenantInvoice"> | string
    dueAt?: DateTimeNullableFilter<"TenantInvoice"> | Date | string | null
    paidAt?: DateTimeNullableFilter<"TenantInvoice"> | Date | string | null
    note?: StringNullableFilter<"TenantInvoice"> | string | null
    createdAt?: DateTimeFilter<"TenantInvoice"> | Date | string
    tenant?: XOR<TenantScalarRelationFilter, TenantWhereInput>
    payments?: TenantPaymentListRelationFilter
  }

  export type TenantInvoiceOrderByWithRelationInput = {
    id?: SortOrder
    number?: SortOrder
    tenantId?: SortOrder
    planCode?: SortOrder
    termLabel?: SortOrder
    studentCount?: SortOrder
    amountCents?: SortOrder
    status?: SortOrder
    dueAt?: SortOrderInput | SortOrder
    paidAt?: SortOrderInput | SortOrder
    note?: SortOrderInput | SortOrder
    createdAt?: SortOrder
    tenant?: TenantOrderByWithRelationInput
    payments?: TenantPaymentOrderByRelationAggregateInput
  }

  export type TenantInvoiceWhereUniqueInput = Prisma.AtLeast<{
    id?: string
    number?: string
    AND?: TenantInvoiceWhereInput | TenantInvoiceWhereInput[]
    OR?: TenantInvoiceWhereInput[]
    NOT?: TenantInvoiceWhereInput | TenantInvoiceWhereInput[]
    tenantId?: StringFilter<"TenantInvoice"> | string
    planCode?: StringFilter<"TenantInvoice"> | string
    termLabel?: StringFilter<"TenantInvoice"> | string
    studentCount?: IntFilter<"TenantInvoice"> | number
    amountCents?: IntFilter<"TenantInvoice"> | number
    status?: StringFilter<"TenantInvoice"> | string
    dueAt?: DateTimeNullableFilter<"TenantInvoice"> | Date | string | null
    paidAt?: DateTimeNullableFilter<"TenantInvoice"> | Date | string | null
    note?: StringNullableFilter<"TenantInvoice"> | string | null
    createdAt?: DateTimeFilter<"TenantInvoice"> | Date | string
    tenant?: XOR<TenantScalarRelationFilter, TenantWhereInput>
    payments?: TenantPaymentListRelationFilter
  }, "id" | "number">

  export type TenantInvoiceOrderByWithAggregationInput = {
    id?: SortOrder
    number?: SortOrder
    tenantId?: SortOrder
    planCode?: SortOrder
    termLabel?: SortOrder
    studentCount?: SortOrder
    amountCents?: SortOrder
    status?: SortOrder
    dueAt?: SortOrderInput | SortOrder
    paidAt?: SortOrderInput | SortOrder
    note?: SortOrderInput | SortOrder
    createdAt?: SortOrder
    _count?: TenantInvoiceCountOrderByAggregateInput
    _avg?: TenantInvoiceAvgOrderByAggregateInput
    _max?: TenantInvoiceMaxOrderByAggregateInput
    _min?: TenantInvoiceMinOrderByAggregateInput
    _sum?: TenantInvoiceSumOrderByAggregateInput
  }

  export type TenantInvoiceScalarWhereWithAggregatesInput = {
    AND?: TenantInvoiceScalarWhereWithAggregatesInput | TenantInvoiceScalarWhereWithAggregatesInput[]
    OR?: TenantInvoiceScalarWhereWithAggregatesInput[]
    NOT?: TenantInvoiceScalarWhereWithAggregatesInput | TenantInvoiceScalarWhereWithAggregatesInput[]
    id?: StringWithAggregatesFilter<"TenantInvoice"> | string
    number?: StringWithAggregatesFilter<"TenantInvoice"> | string
    tenantId?: StringWithAggregatesFilter<"TenantInvoice"> | string
    planCode?: StringWithAggregatesFilter<"TenantInvoice"> | string
    termLabel?: StringWithAggregatesFilter<"TenantInvoice"> | string
    studentCount?: IntWithAggregatesFilter<"TenantInvoice"> | number
    amountCents?: IntWithAggregatesFilter<"TenantInvoice"> | number
    status?: StringWithAggregatesFilter<"TenantInvoice"> | string
    dueAt?: DateTimeNullableWithAggregatesFilter<"TenantInvoice"> | Date | string | null
    paidAt?: DateTimeNullableWithAggregatesFilter<"TenantInvoice"> | Date | string | null
    note?: StringNullableWithAggregatesFilter<"TenantInvoice"> | string | null
    createdAt?: DateTimeWithAggregatesFilter<"TenantInvoice"> | Date | string
  }

  export type TenantPaymentWhereInput = {
    AND?: TenantPaymentWhereInput | TenantPaymentWhereInput[]
    OR?: TenantPaymentWhereInput[]
    NOT?: TenantPaymentWhereInput | TenantPaymentWhereInput[]
    id?: StringFilter<"TenantPayment"> | string
    invoiceId?: StringFilter<"TenantPayment"> | string
    amountCents?: IntFilter<"TenantPayment"> | number
    channel?: StringFilter<"TenantPayment"> | string
    reference?: StringNullableFilter<"TenantPayment"> | string | null
    recordedBy?: StringFilter<"TenantPayment"> | string
    recordedAt?: DateTimeFilter<"TenantPayment"> | Date | string
    invoice?: XOR<TenantInvoiceScalarRelationFilter, TenantInvoiceWhereInput>
  }

  export type TenantPaymentOrderByWithRelationInput = {
    id?: SortOrder
    invoiceId?: SortOrder
    amountCents?: SortOrder
    channel?: SortOrder
    reference?: SortOrderInput | SortOrder
    recordedBy?: SortOrder
    recordedAt?: SortOrder
    invoice?: TenantInvoiceOrderByWithRelationInput
  }

  export type TenantPaymentWhereUniqueInput = Prisma.AtLeast<{
    id?: string
    AND?: TenantPaymentWhereInput | TenantPaymentWhereInput[]
    OR?: TenantPaymentWhereInput[]
    NOT?: TenantPaymentWhereInput | TenantPaymentWhereInput[]
    invoiceId?: StringFilter<"TenantPayment"> | string
    amountCents?: IntFilter<"TenantPayment"> | number
    channel?: StringFilter<"TenantPayment"> | string
    reference?: StringNullableFilter<"TenantPayment"> | string | null
    recordedBy?: StringFilter<"TenantPayment"> | string
    recordedAt?: DateTimeFilter<"TenantPayment"> | Date | string
    invoice?: XOR<TenantInvoiceScalarRelationFilter, TenantInvoiceWhereInput>
  }, "id">

  export type TenantPaymentOrderByWithAggregationInput = {
    id?: SortOrder
    invoiceId?: SortOrder
    amountCents?: SortOrder
    channel?: SortOrder
    reference?: SortOrderInput | SortOrder
    recordedBy?: SortOrder
    recordedAt?: SortOrder
    _count?: TenantPaymentCountOrderByAggregateInput
    _avg?: TenantPaymentAvgOrderByAggregateInput
    _max?: TenantPaymentMaxOrderByAggregateInput
    _min?: TenantPaymentMinOrderByAggregateInput
    _sum?: TenantPaymentSumOrderByAggregateInput
  }

  export type TenantPaymentScalarWhereWithAggregatesInput = {
    AND?: TenantPaymentScalarWhereWithAggregatesInput | TenantPaymentScalarWhereWithAggregatesInput[]
    OR?: TenantPaymentScalarWhereWithAggregatesInput[]
    NOT?: TenantPaymentScalarWhereWithAggregatesInput | TenantPaymentScalarWhereWithAggregatesInput[]
    id?: StringWithAggregatesFilter<"TenantPayment"> | string
    invoiceId?: StringWithAggregatesFilter<"TenantPayment"> | string
    amountCents?: IntWithAggregatesFilter<"TenantPayment"> | number
    channel?: StringWithAggregatesFilter<"TenantPayment"> | string
    reference?: StringNullableWithAggregatesFilter<"TenantPayment"> | string | null
    recordedBy?: StringWithAggregatesFilter<"TenantPayment"> | string
    recordedAt?: DateTimeWithAggregatesFilter<"TenantPayment"> | Date | string
  }

  export type UserIndexWhereInput = {
    AND?: UserIndexWhereInput | UserIndexWhereInput[]
    OR?: UserIndexWhereInput[]
    NOT?: UserIndexWhereInput | UserIndexWhereInput[]
    id?: StringFilter<"UserIndex"> | string
    email?: StringFilter<"UserIndex"> | string
    tenantId?: StringFilter<"UserIndex"> | string
    userId?: StringNullableFilter<"UserIndex"> | string | null
    role?: StringNullableFilter<"UserIndex"> | string | null
    createdAt?: DateTimeFilter<"UserIndex"> | Date | string
    tenant?: XOR<TenantScalarRelationFilter, TenantWhereInput>
  }

  export type UserIndexOrderByWithRelationInput = {
    id?: SortOrder
    email?: SortOrder
    tenantId?: SortOrder
    userId?: SortOrderInput | SortOrder
    role?: SortOrderInput | SortOrder
    createdAt?: SortOrder
    tenant?: TenantOrderByWithRelationInput
  }

  export type UserIndexWhereUniqueInput = Prisma.AtLeast<{
    id?: string
    email?: string
    AND?: UserIndexWhereInput | UserIndexWhereInput[]
    OR?: UserIndexWhereInput[]
    NOT?: UserIndexWhereInput | UserIndexWhereInput[]
    tenantId?: StringFilter<"UserIndex"> | string
    userId?: StringNullableFilter<"UserIndex"> | string | null
    role?: StringNullableFilter<"UserIndex"> | string | null
    createdAt?: DateTimeFilter<"UserIndex"> | Date | string
    tenant?: XOR<TenantScalarRelationFilter, TenantWhereInput>
  }, "id" | "email">

  export type UserIndexOrderByWithAggregationInput = {
    id?: SortOrder
    email?: SortOrder
    tenantId?: SortOrder
    userId?: SortOrderInput | SortOrder
    role?: SortOrderInput | SortOrder
    createdAt?: SortOrder
    _count?: UserIndexCountOrderByAggregateInput
    _max?: UserIndexMaxOrderByAggregateInput
    _min?: UserIndexMinOrderByAggregateInput
  }

  export type UserIndexScalarWhereWithAggregatesInput = {
    AND?: UserIndexScalarWhereWithAggregatesInput | UserIndexScalarWhereWithAggregatesInput[]
    OR?: UserIndexScalarWhereWithAggregatesInput[]
    NOT?: UserIndexScalarWhereWithAggregatesInput | UserIndexScalarWhereWithAggregatesInput[]
    id?: StringWithAggregatesFilter<"UserIndex"> | string
    email?: StringWithAggregatesFilter<"UserIndex"> | string
    tenantId?: StringWithAggregatesFilter<"UserIndex"> | string
    userId?: StringNullableWithAggregatesFilter<"UserIndex"> | string | null
    role?: StringNullableWithAggregatesFilter<"UserIndex"> | string | null
    createdAt?: DateTimeWithAggregatesFilter<"UserIndex"> | Date | string
  }

  export type OperatorAliasWhereInput = {
    AND?: OperatorAliasWhereInput | OperatorAliasWhereInput[]
    OR?: OperatorAliasWhereInput[]
    NOT?: OperatorAliasWhereInput | OperatorAliasWhereInput[]
    id?: StringFilter<"OperatorAlias"> | string
    username?: StringFilter<"OperatorAlias"> | string
    email?: StringFilter<"OperatorAlias"> | string
    name?: StringNullableFilter<"OperatorAlias"> | string | null
  }

  export type OperatorAliasOrderByWithRelationInput = {
    id?: SortOrder
    username?: SortOrder
    email?: SortOrder
    name?: SortOrderInput | SortOrder
  }

  export type OperatorAliasWhereUniqueInput = Prisma.AtLeast<{
    id?: string
    username?: string
    AND?: OperatorAliasWhereInput | OperatorAliasWhereInput[]
    OR?: OperatorAliasWhereInput[]
    NOT?: OperatorAliasWhereInput | OperatorAliasWhereInput[]
    email?: StringFilter<"OperatorAlias"> | string
    name?: StringNullableFilter<"OperatorAlias"> | string | null
  }, "id" | "username">

  export type OperatorAliasOrderByWithAggregationInput = {
    id?: SortOrder
    username?: SortOrder
    email?: SortOrder
    name?: SortOrderInput | SortOrder
    _count?: OperatorAliasCountOrderByAggregateInput
    _max?: OperatorAliasMaxOrderByAggregateInput
    _min?: OperatorAliasMinOrderByAggregateInput
  }

  export type OperatorAliasScalarWhereWithAggregatesInput = {
    AND?: OperatorAliasScalarWhereWithAggregatesInput | OperatorAliasScalarWhereWithAggregatesInput[]
    OR?: OperatorAliasScalarWhereWithAggregatesInput[]
    NOT?: OperatorAliasScalarWhereWithAggregatesInput | OperatorAliasScalarWhereWithAggregatesInput[]
    id?: StringWithAggregatesFilter<"OperatorAlias"> | string
    username?: StringWithAggregatesFilter<"OperatorAlias"> | string
    email?: StringWithAggregatesFilter<"OperatorAlias"> | string
    name?: StringNullableWithAggregatesFilter<"OperatorAlias"> | string | null
  }

  export type PlanCreateInput = {
    id?: string
    code: string
    name: string
    description?: string
    pricePerStudentPerTermCents?: number
    moduleCodes?: string
    maxStudents?: number | null
    trialDays?: number
    features?: string
    active?: boolean
    sortOrder?: number
    createdAt?: Date | string
    updatedAt?: Date | string
  }

  export type PlanUncheckedCreateInput = {
    id?: string
    code: string
    name: string
    description?: string
    pricePerStudentPerTermCents?: number
    moduleCodes?: string
    maxStudents?: number | null
    trialDays?: number
    features?: string
    active?: boolean
    sortOrder?: number
    createdAt?: Date | string
    updatedAt?: Date | string
  }

  export type PlanUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    code?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    description?: StringFieldUpdateOperationsInput | string
    pricePerStudentPerTermCents?: IntFieldUpdateOperationsInput | number
    moduleCodes?: StringFieldUpdateOperationsInput | string
    maxStudents?: NullableIntFieldUpdateOperationsInput | number | null
    trialDays?: IntFieldUpdateOperationsInput | number
    features?: StringFieldUpdateOperationsInput | string
    active?: BoolFieldUpdateOperationsInput | boolean
    sortOrder?: IntFieldUpdateOperationsInput | number
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type PlanUncheckedUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    code?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    description?: StringFieldUpdateOperationsInput | string
    pricePerStudentPerTermCents?: IntFieldUpdateOperationsInput | number
    moduleCodes?: StringFieldUpdateOperationsInput | string
    maxStudents?: NullableIntFieldUpdateOperationsInput | number | null
    trialDays?: IntFieldUpdateOperationsInput | number
    features?: StringFieldUpdateOperationsInput | string
    active?: BoolFieldUpdateOperationsInput | boolean
    sortOrder?: IntFieldUpdateOperationsInput | number
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type PlanCreateManyInput = {
    id?: string
    code: string
    name: string
    description?: string
    pricePerStudentPerTermCents?: number
    moduleCodes?: string
    maxStudents?: number | null
    trialDays?: number
    features?: string
    active?: boolean
    sortOrder?: number
    createdAt?: Date | string
    updatedAt?: Date | string
  }

  export type PlanUpdateManyMutationInput = {
    id?: StringFieldUpdateOperationsInput | string
    code?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    description?: StringFieldUpdateOperationsInput | string
    pricePerStudentPerTermCents?: IntFieldUpdateOperationsInput | number
    moduleCodes?: StringFieldUpdateOperationsInput | string
    maxStudents?: NullableIntFieldUpdateOperationsInput | number | null
    trialDays?: IntFieldUpdateOperationsInput | number
    features?: StringFieldUpdateOperationsInput | string
    active?: BoolFieldUpdateOperationsInput | boolean
    sortOrder?: IntFieldUpdateOperationsInput | number
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type PlanUncheckedUpdateManyInput = {
    id?: StringFieldUpdateOperationsInput | string
    code?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    description?: StringFieldUpdateOperationsInput | string
    pricePerStudentPerTermCents?: IntFieldUpdateOperationsInput | number
    moduleCodes?: StringFieldUpdateOperationsInput | string
    maxStudents?: NullableIntFieldUpdateOperationsInput | number | null
    trialDays?: IntFieldUpdateOperationsInput | number
    features?: StringFieldUpdateOperationsInput | string
    active?: BoolFieldUpdateOperationsInput | boolean
    sortOrder?: IntFieldUpdateOperationsInput | number
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type TenantCreateInput = {
    id?: string
    slug: string
    name: string
    dbName: string
    kind?: string
    status?: string
    planCode: string
    adminName: string
    adminEmail: string
    adminPhone?: string | null
    town?: string | null
    region?: string | null
    trialStart?: Date | string | null
    trialEnd?: Date | string | null
    createdAt?: Date | string
    updatedAt?: Date | string
    indexEntries?: UserIndexCreateNestedManyWithoutTenantInput
    invoices?: TenantInvoiceCreateNestedManyWithoutTenantInput
  }

  export type TenantUncheckedCreateInput = {
    id?: string
    slug: string
    name: string
    dbName: string
    kind?: string
    status?: string
    planCode: string
    adminName: string
    adminEmail: string
    adminPhone?: string | null
    town?: string | null
    region?: string | null
    trialStart?: Date | string | null
    trialEnd?: Date | string | null
    createdAt?: Date | string
    updatedAt?: Date | string
    indexEntries?: UserIndexUncheckedCreateNestedManyWithoutTenantInput
    invoices?: TenantInvoiceUncheckedCreateNestedManyWithoutTenantInput
  }

  export type TenantUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    slug?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    dbName?: StringFieldUpdateOperationsInput | string
    kind?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    planCode?: StringFieldUpdateOperationsInput | string
    adminName?: StringFieldUpdateOperationsInput | string
    adminEmail?: StringFieldUpdateOperationsInput | string
    adminPhone?: NullableStringFieldUpdateOperationsInput | string | null
    town?: NullableStringFieldUpdateOperationsInput | string | null
    region?: NullableStringFieldUpdateOperationsInput | string | null
    trialStart?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    trialEnd?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    indexEntries?: UserIndexUpdateManyWithoutTenantNestedInput
    invoices?: TenantInvoiceUpdateManyWithoutTenantNestedInput
  }

  export type TenantUncheckedUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    slug?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    dbName?: StringFieldUpdateOperationsInput | string
    kind?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    planCode?: StringFieldUpdateOperationsInput | string
    adminName?: StringFieldUpdateOperationsInput | string
    adminEmail?: StringFieldUpdateOperationsInput | string
    adminPhone?: NullableStringFieldUpdateOperationsInput | string | null
    town?: NullableStringFieldUpdateOperationsInput | string | null
    region?: NullableStringFieldUpdateOperationsInput | string | null
    trialStart?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    trialEnd?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    indexEntries?: UserIndexUncheckedUpdateManyWithoutTenantNestedInput
    invoices?: TenantInvoiceUncheckedUpdateManyWithoutTenantNestedInput
  }

  export type TenantCreateManyInput = {
    id?: string
    slug: string
    name: string
    dbName: string
    kind?: string
    status?: string
    planCode: string
    adminName: string
    adminEmail: string
    adminPhone?: string | null
    town?: string | null
    region?: string | null
    trialStart?: Date | string | null
    trialEnd?: Date | string | null
    createdAt?: Date | string
    updatedAt?: Date | string
  }

  export type TenantUpdateManyMutationInput = {
    id?: StringFieldUpdateOperationsInput | string
    slug?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    dbName?: StringFieldUpdateOperationsInput | string
    kind?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    planCode?: StringFieldUpdateOperationsInput | string
    adminName?: StringFieldUpdateOperationsInput | string
    adminEmail?: StringFieldUpdateOperationsInput | string
    adminPhone?: NullableStringFieldUpdateOperationsInput | string | null
    town?: NullableStringFieldUpdateOperationsInput | string | null
    region?: NullableStringFieldUpdateOperationsInput | string | null
    trialStart?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    trialEnd?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type TenantUncheckedUpdateManyInput = {
    id?: StringFieldUpdateOperationsInput | string
    slug?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    dbName?: StringFieldUpdateOperationsInput | string
    kind?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    planCode?: StringFieldUpdateOperationsInput | string
    adminName?: StringFieldUpdateOperationsInput | string
    adminEmail?: StringFieldUpdateOperationsInput | string
    adminPhone?: NullableStringFieldUpdateOperationsInput | string | null
    town?: NullableStringFieldUpdateOperationsInput | string | null
    region?: NullableStringFieldUpdateOperationsInput | string | null
    trialStart?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    trialEnd?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type TenantInvoiceCreateInput = {
    id?: string
    number: string
    planCode: string
    termLabel: string
    studentCount: number
    amountCents: number
    status?: string
    dueAt?: Date | string | null
    paidAt?: Date | string | null
    note?: string | null
    createdAt?: Date | string
    tenant: TenantCreateNestedOneWithoutInvoicesInput
    payments?: TenantPaymentCreateNestedManyWithoutInvoiceInput
  }

  export type TenantInvoiceUncheckedCreateInput = {
    id?: string
    number: string
    tenantId: string
    planCode: string
    termLabel: string
    studentCount: number
    amountCents: number
    status?: string
    dueAt?: Date | string | null
    paidAt?: Date | string | null
    note?: string | null
    createdAt?: Date | string
    payments?: TenantPaymentUncheckedCreateNestedManyWithoutInvoiceInput
  }

  export type TenantInvoiceUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    number?: StringFieldUpdateOperationsInput | string
    planCode?: StringFieldUpdateOperationsInput | string
    termLabel?: StringFieldUpdateOperationsInput | string
    studentCount?: IntFieldUpdateOperationsInput | number
    amountCents?: IntFieldUpdateOperationsInput | number
    status?: StringFieldUpdateOperationsInput | string
    dueAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    paidAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    note?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    tenant?: TenantUpdateOneRequiredWithoutInvoicesNestedInput
    payments?: TenantPaymentUpdateManyWithoutInvoiceNestedInput
  }

  export type TenantInvoiceUncheckedUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    number?: StringFieldUpdateOperationsInput | string
    tenantId?: StringFieldUpdateOperationsInput | string
    planCode?: StringFieldUpdateOperationsInput | string
    termLabel?: StringFieldUpdateOperationsInput | string
    studentCount?: IntFieldUpdateOperationsInput | number
    amountCents?: IntFieldUpdateOperationsInput | number
    status?: StringFieldUpdateOperationsInput | string
    dueAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    paidAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    note?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    payments?: TenantPaymentUncheckedUpdateManyWithoutInvoiceNestedInput
  }

  export type TenantInvoiceCreateManyInput = {
    id?: string
    number: string
    tenantId: string
    planCode: string
    termLabel: string
    studentCount: number
    amountCents: number
    status?: string
    dueAt?: Date | string | null
    paidAt?: Date | string | null
    note?: string | null
    createdAt?: Date | string
  }

  export type TenantInvoiceUpdateManyMutationInput = {
    id?: StringFieldUpdateOperationsInput | string
    number?: StringFieldUpdateOperationsInput | string
    planCode?: StringFieldUpdateOperationsInput | string
    termLabel?: StringFieldUpdateOperationsInput | string
    studentCount?: IntFieldUpdateOperationsInput | number
    amountCents?: IntFieldUpdateOperationsInput | number
    status?: StringFieldUpdateOperationsInput | string
    dueAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    paidAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    note?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type TenantInvoiceUncheckedUpdateManyInput = {
    id?: StringFieldUpdateOperationsInput | string
    number?: StringFieldUpdateOperationsInput | string
    tenantId?: StringFieldUpdateOperationsInput | string
    planCode?: StringFieldUpdateOperationsInput | string
    termLabel?: StringFieldUpdateOperationsInput | string
    studentCount?: IntFieldUpdateOperationsInput | number
    amountCents?: IntFieldUpdateOperationsInput | number
    status?: StringFieldUpdateOperationsInput | string
    dueAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    paidAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    note?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type TenantPaymentCreateInput = {
    id?: string
    amountCents: number
    channel: string
    reference?: string | null
    recordedBy: string
    recordedAt?: Date | string
    invoice: TenantInvoiceCreateNestedOneWithoutPaymentsInput
  }

  export type TenantPaymentUncheckedCreateInput = {
    id?: string
    invoiceId: string
    amountCents: number
    channel: string
    reference?: string | null
    recordedBy: string
    recordedAt?: Date | string
  }

  export type TenantPaymentUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    amountCents?: IntFieldUpdateOperationsInput | number
    channel?: StringFieldUpdateOperationsInput | string
    reference?: NullableStringFieldUpdateOperationsInput | string | null
    recordedBy?: StringFieldUpdateOperationsInput | string
    recordedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    invoice?: TenantInvoiceUpdateOneRequiredWithoutPaymentsNestedInput
  }

  export type TenantPaymentUncheckedUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    invoiceId?: StringFieldUpdateOperationsInput | string
    amountCents?: IntFieldUpdateOperationsInput | number
    channel?: StringFieldUpdateOperationsInput | string
    reference?: NullableStringFieldUpdateOperationsInput | string | null
    recordedBy?: StringFieldUpdateOperationsInput | string
    recordedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type TenantPaymentCreateManyInput = {
    id?: string
    invoiceId: string
    amountCents: number
    channel: string
    reference?: string | null
    recordedBy: string
    recordedAt?: Date | string
  }

  export type TenantPaymentUpdateManyMutationInput = {
    id?: StringFieldUpdateOperationsInput | string
    amountCents?: IntFieldUpdateOperationsInput | number
    channel?: StringFieldUpdateOperationsInput | string
    reference?: NullableStringFieldUpdateOperationsInput | string | null
    recordedBy?: StringFieldUpdateOperationsInput | string
    recordedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type TenantPaymentUncheckedUpdateManyInput = {
    id?: StringFieldUpdateOperationsInput | string
    invoiceId?: StringFieldUpdateOperationsInput | string
    amountCents?: IntFieldUpdateOperationsInput | number
    channel?: StringFieldUpdateOperationsInput | string
    reference?: NullableStringFieldUpdateOperationsInput | string | null
    recordedBy?: StringFieldUpdateOperationsInput | string
    recordedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type UserIndexCreateInput = {
    id?: string
    email: string
    userId?: string | null
    role?: string | null
    createdAt?: Date | string
    tenant: TenantCreateNestedOneWithoutIndexEntriesInput
  }

  export type UserIndexUncheckedCreateInput = {
    id?: string
    email: string
    tenantId: string
    userId?: string | null
    role?: string | null
    createdAt?: Date | string
  }

  export type UserIndexUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    email?: StringFieldUpdateOperationsInput | string
    userId?: NullableStringFieldUpdateOperationsInput | string | null
    role?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    tenant?: TenantUpdateOneRequiredWithoutIndexEntriesNestedInput
  }

  export type UserIndexUncheckedUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    email?: StringFieldUpdateOperationsInput | string
    tenantId?: StringFieldUpdateOperationsInput | string
    userId?: NullableStringFieldUpdateOperationsInput | string | null
    role?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type UserIndexCreateManyInput = {
    id?: string
    email: string
    tenantId: string
    userId?: string | null
    role?: string | null
    createdAt?: Date | string
  }

  export type UserIndexUpdateManyMutationInput = {
    id?: StringFieldUpdateOperationsInput | string
    email?: StringFieldUpdateOperationsInput | string
    userId?: NullableStringFieldUpdateOperationsInput | string | null
    role?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type UserIndexUncheckedUpdateManyInput = {
    id?: StringFieldUpdateOperationsInput | string
    email?: StringFieldUpdateOperationsInput | string
    tenantId?: StringFieldUpdateOperationsInput | string
    userId?: NullableStringFieldUpdateOperationsInput | string | null
    role?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type OperatorAliasCreateInput = {
    id?: string
    username: string
    email: string
    name?: string | null
  }

  export type OperatorAliasUncheckedCreateInput = {
    id?: string
    username: string
    email: string
    name?: string | null
  }

  export type OperatorAliasUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    username?: StringFieldUpdateOperationsInput | string
    email?: StringFieldUpdateOperationsInput | string
    name?: NullableStringFieldUpdateOperationsInput | string | null
  }

  export type OperatorAliasUncheckedUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    username?: StringFieldUpdateOperationsInput | string
    email?: StringFieldUpdateOperationsInput | string
    name?: NullableStringFieldUpdateOperationsInput | string | null
  }

  export type OperatorAliasCreateManyInput = {
    id?: string
    username: string
    email: string
    name?: string | null
  }

  export type OperatorAliasUpdateManyMutationInput = {
    id?: StringFieldUpdateOperationsInput | string
    username?: StringFieldUpdateOperationsInput | string
    email?: StringFieldUpdateOperationsInput | string
    name?: NullableStringFieldUpdateOperationsInput | string | null
  }

  export type OperatorAliasUncheckedUpdateManyInput = {
    id?: StringFieldUpdateOperationsInput | string
    username?: StringFieldUpdateOperationsInput | string
    email?: StringFieldUpdateOperationsInput | string
    name?: NullableStringFieldUpdateOperationsInput | string | null
  }

  export type StringFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel>
    in?: string[] | ListStringFieldRefInput<$PrismaModel>
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel>
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    mode?: QueryMode
    not?: NestedStringFilter<$PrismaModel> | string
  }

  export type IntFilter<$PrismaModel = never> = {
    equals?: number | IntFieldRefInput<$PrismaModel>
    in?: number[] | ListIntFieldRefInput<$PrismaModel>
    notIn?: number[] | ListIntFieldRefInput<$PrismaModel>
    lt?: number | IntFieldRefInput<$PrismaModel>
    lte?: number | IntFieldRefInput<$PrismaModel>
    gt?: number | IntFieldRefInput<$PrismaModel>
    gte?: number | IntFieldRefInput<$PrismaModel>
    not?: NestedIntFilter<$PrismaModel> | number
  }

  export type IntNullableFilter<$PrismaModel = never> = {
    equals?: number | IntFieldRefInput<$PrismaModel> | null
    in?: number[] | ListIntFieldRefInput<$PrismaModel> | null
    notIn?: number[] | ListIntFieldRefInput<$PrismaModel> | null
    lt?: number | IntFieldRefInput<$PrismaModel>
    lte?: number | IntFieldRefInput<$PrismaModel>
    gt?: number | IntFieldRefInput<$PrismaModel>
    gte?: number | IntFieldRefInput<$PrismaModel>
    not?: NestedIntNullableFilter<$PrismaModel> | number | null
  }

  export type BoolFilter<$PrismaModel = never> = {
    equals?: boolean | BooleanFieldRefInput<$PrismaModel>
    not?: NestedBoolFilter<$PrismaModel> | boolean
  }

  export type DateTimeFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeFilter<$PrismaModel> | Date | string
  }

  export type SortOrderInput = {
    sort: SortOrder
    nulls?: NullsOrder
  }

  export type PlanCountOrderByAggregateInput = {
    id?: SortOrder
    code?: SortOrder
    name?: SortOrder
    description?: SortOrder
    pricePerStudentPerTermCents?: SortOrder
    moduleCodes?: SortOrder
    maxStudents?: SortOrder
    trialDays?: SortOrder
    features?: SortOrder
    active?: SortOrder
    sortOrder?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type PlanAvgOrderByAggregateInput = {
    pricePerStudentPerTermCents?: SortOrder
    maxStudents?: SortOrder
    trialDays?: SortOrder
    sortOrder?: SortOrder
  }

  export type PlanMaxOrderByAggregateInput = {
    id?: SortOrder
    code?: SortOrder
    name?: SortOrder
    description?: SortOrder
    pricePerStudentPerTermCents?: SortOrder
    moduleCodes?: SortOrder
    maxStudents?: SortOrder
    trialDays?: SortOrder
    features?: SortOrder
    active?: SortOrder
    sortOrder?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type PlanMinOrderByAggregateInput = {
    id?: SortOrder
    code?: SortOrder
    name?: SortOrder
    description?: SortOrder
    pricePerStudentPerTermCents?: SortOrder
    moduleCodes?: SortOrder
    maxStudents?: SortOrder
    trialDays?: SortOrder
    features?: SortOrder
    active?: SortOrder
    sortOrder?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type PlanSumOrderByAggregateInput = {
    pricePerStudentPerTermCents?: SortOrder
    maxStudents?: SortOrder
    trialDays?: SortOrder
    sortOrder?: SortOrder
  }

  export type StringWithAggregatesFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel>
    in?: string[] | ListStringFieldRefInput<$PrismaModel>
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel>
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    mode?: QueryMode
    not?: NestedStringWithAggregatesFilter<$PrismaModel> | string
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedStringFilter<$PrismaModel>
    _max?: NestedStringFilter<$PrismaModel>
  }

  export type IntWithAggregatesFilter<$PrismaModel = never> = {
    equals?: number | IntFieldRefInput<$PrismaModel>
    in?: number[] | ListIntFieldRefInput<$PrismaModel>
    notIn?: number[] | ListIntFieldRefInput<$PrismaModel>
    lt?: number | IntFieldRefInput<$PrismaModel>
    lte?: number | IntFieldRefInput<$PrismaModel>
    gt?: number | IntFieldRefInput<$PrismaModel>
    gte?: number | IntFieldRefInput<$PrismaModel>
    not?: NestedIntWithAggregatesFilter<$PrismaModel> | number
    _count?: NestedIntFilter<$PrismaModel>
    _avg?: NestedFloatFilter<$PrismaModel>
    _sum?: NestedIntFilter<$PrismaModel>
    _min?: NestedIntFilter<$PrismaModel>
    _max?: NestedIntFilter<$PrismaModel>
  }

  export type IntNullableWithAggregatesFilter<$PrismaModel = never> = {
    equals?: number | IntFieldRefInput<$PrismaModel> | null
    in?: number[] | ListIntFieldRefInput<$PrismaModel> | null
    notIn?: number[] | ListIntFieldRefInput<$PrismaModel> | null
    lt?: number | IntFieldRefInput<$PrismaModel>
    lte?: number | IntFieldRefInput<$PrismaModel>
    gt?: number | IntFieldRefInput<$PrismaModel>
    gte?: number | IntFieldRefInput<$PrismaModel>
    not?: NestedIntNullableWithAggregatesFilter<$PrismaModel> | number | null
    _count?: NestedIntNullableFilter<$PrismaModel>
    _avg?: NestedFloatNullableFilter<$PrismaModel>
    _sum?: NestedIntNullableFilter<$PrismaModel>
    _min?: NestedIntNullableFilter<$PrismaModel>
    _max?: NestedIntNullableFilter<$PrismaModel>
  }

  export type BoolWithAggregatesFilter<$PrismaModel = never> = {
    equals?: boolean | BooleanFieldRefInput<$PrismaModel>
    not?: NestedBoolWithAggregatesFilter<$PrismaModel> | boolean
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedBoolFilter<$PrismaModel>
    _max?: NestedBoolFilter<$PrismaModel>
  }

  export type DateTimeWithAggregatesFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeWithAggregatesFilter<$PrismaModel> | Date | string
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedDateTimeFilter<$PrismaModel>
    _max?: NestedDateTimeFilter<$PrismaModel>
  }

  export type StringNullableFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel> | null
    in?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    mode?: QueryMode
    not?: NestedStringNullableFilter<$PrismaModel> | string | null
  }

  export type DateTimeNullableFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel> | null
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel> | null
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel> | null
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeNullableFilter<$PrismaModel> | Date | string | null
  }

  export type UserIndexListRelationFilter = {
    every?: UserIndexWhereInput
    some?: UserIndexWhereInput
    none?: UserIndexWhereInput
  }

  export type TenantInvoiceListRelationFilter = {
    every?: TenantInvoiceWhereInput
    some?: TenantInvoiceWhereInput
    none?: TenantInvoiceWhereInput
  }

  export type UserIndexOrderByRelationAggregateInput = {
    _count?: SortOrder
  }

  export type TenantInvoiceOrderByRelationAggregateInput = {
    _count?: SortOrder
  }

  export type TenantCountOrderByAggregateInput = {
    id?: SortOrder
    slug?: SortOrder
    name?: SortOrder
    dbName?: SortOrder
    kind?: SortOrder
    status?: SortOrder
    planCode?: SortOrder
    adminName?: SortOrder
    adminEmail?: SortOrder
    adminPhone?: SortOrder
    town?: SortOrder
    region?: SortOrder
    trialStart?: SortOrder
    trialEnd?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type TenantMaxOrderByAggregateInput = {
    id?: SortOrder
    slug?: SortOrder
    name?: SortOrder
    dbName?: SortOrder
    kind?: SortOrder
    status?: SortOrder
    planCode?: SortOrder
    adminName?: SortOrder
    adminEmail?: SortOrder
    adminPhone?: SortOrder
    town?: SortOrder
    region?: SortOrder
    trialStart?: SortOrder
    trialEnd?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type TenantMinOrderByAggregateInput = {
    id?: SortOrder
    slug?: SortOrder
    name?: SortOrder
    dbName?: SortOrder
    kind?: SortOrder
    status?: SortOrder
    planCode?: SortOrder
    adminName?: SortOrder
    adminEmail?: SortOrder
    adminPhone?: SortOrder
    town?: SortOrder
    region?: SortOrder
    trialStart?: SortOrder
    trialEnd?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type StringNullableWithAggregatesFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel> | null
    in?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    mode?: QueryMode
    not?: NestedStringNullableWithAggregatesFilter<$PrismaModel> | string | null
    _count?: NestedIntNullableFilter<$PrismaModel>
    _min?: NestedStringNullableFilter<$PrismaModel>
    _max?: NestedStringNullableFilter<$PrismaModel>
  }

  export type DateTimeNullableWithAggregatesFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel> | null
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel> | null
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel> | null
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeNullableWithAggregatesFilter<$PrismaModel> | Date | string | null
    _count?: NestedIntNullableFilter<$PrismaModel>
    _min?: NestedDateTimeNullableFilter<$PrismaModel>
    _max?: NestedDateTimeNullableFilter<$PrismaModel>
  }

  export type TenantScalarRelationFilter = {
    is?: TenantWhereInput
    isNot?: TenantWhereInput
  }

  export type TenantPaymentListRelationFilter = {
    every?: TenantPaymentWhereInput
    some?: TenantPaymentWhereInput
    none?: TenantPaymentWhereInput
  }

  export type TenantPaymentOrderByRelationAggregateInput = {
    _count?: SortOrder
  }

  export type TenantInvoiceCountOrderByAggregateInput = {
    id?: SortOrder
    number?: SortOrder
    tenantId?: SortOrder
    planCode?: SortOrder
    termLabel?: SortOrder
    studentCount?: SortOrder
    amountCents?: SortOrder
    status?: SortOrder
    dueAt?: SortOrder
    paidAt?: SortOrder
    note?: SortOrder
    createdAt?: SortOrder
  }

  export type TenantInvoiceAvgOrderByAggregateInput = {
    studentCount?: SortOrder
    amountCents?: SortOrder
  }

  export type TenantInvoiceMaxOrderByAggregateInput = {
    id?: SortOrder
    number?: SortOrder
    tenantId?: SortOrder
    planCode?: SortOrder
    termLabel?: SortOrder
    studentCount?: SortOrder
    amountCents?: SortOrder
    status?: SortOrder
    dueAt?: SortOrder
    paidAt?: SortOrder
    note?: SortOrder
    createdAt?: SortOrder
  }

  export type TenantInvoiceMinOrderByAggregateInput = {
    id?: SortOrder
    number?: SortOrder
    tenantId?: SortOrder
    planCode?: SortOrder
    termLabel?: SortOrder
    studentCount?: SortOrder
    amountCents?: SortOrder
    status?: SortOrder
    dueAt?: SortOrder
    paidAt?: SortOrder
    note?: SortOrder
    createdAt?: SortOrder
  }

  export type TenantInvoiceSumOrderByAggregateInput = {
    studentCount?: SortOrder
    amountCents?: SortOrder
  }

  export type TenantInvoiceScalarRelationFilter = {
    is?: TenantInvoiceWhereInput
    isNot?: TenantInvoiceWhereInput
  }

  export type TenantPaymentCountOrderByAggregateInput = {
    id?: SortOrder
    invoiceId?: SortOrder
    amountCents?: SortOrder
    channel?: SortOrder
    reference?: SortOrder
    recordedBy?: SortOrder
    recordedAt?: SortOrder
  }

  export type TenantPaymentAvgOrderByAggregateInput = {
    amountCents?: SortOrder
  }

  export type TenantPaymentMaxOrderByAggregateInput = {
    id?: SortOrder
    invoiceId?: SortOrder
    amountCents?: SortOrder
    channel?: SortOrder
    reference?: SortOrder
    recordedBy?: SortOrder
    recordedAt?: SortOrder
  }

  export type TenantPaymentMinOrderByAggregateInput = {
    id?: SortOrder
    invoiceId?: SortOrder
    amountCents?: SortOrder
    channel?: SortOrder
    reference?: SortOrder
    recordedBy?: SortOrder
    recordedAt?: SortOrder
  }

  export type TenantPaymentSumOrderByAggregateInput = {
    amountCents?: SortOrder
  }

  export type UserIndexCountOrderByAggregateInput = {
    id?: SortOrder
    email?: SortOrder
    tenantId?: SortOrder
    userId?: SortOrder
    role?: SortOrder
    createdAt?: SortOrder
  }

  export type UserIndexMaxOrderByAggregateInput = {
    id?: SortOrder
    email?: SortOrder
    tenantId?: SortOrder
    userId?: SortOrder
    role?: SortOrder
    createdAt?: SortOrder
  }

  export type UserIndexMinOrderByAggregateInput = {
    id?: SortOrder
    email?: SortOrder
    tenantId?: SortOrder
    userId?: SortOrder
    role?: SortOrder
    createdAt?: SortOrder
  }

  export type OperatorAliasCountOrderByAggregateInput = {
    id?: SortOrder
    username?: SortOrder
    email?: SortOrder
    name?: SortOrder
  }

  export type OperatorAliasMaxOrderByAggregateInput = {
    id?: SortOrder
    username?: SortOrder
    email?: SortOrder
    name?: SortOrder
  }

  export type OperatorAliasMinOrderByAggregateInput = {
    id?: SortOrder
    username?: SortOrder
    email?: SortOrder
    name?: SortOrder
  }

  export type StringFieldUpdateOperationsInput = {
    set?: string
  }

  export type IntFieldUpdateOperationsInput = {
    set?: number
    increment?: number
    decrement?: number
    multiply?: number
    divide?: number
  }

  export type NullableIntFieldUpdateOperationsInput = {
    set?: number | null
    increment?: number
    decrement?: number
    multiply?: number
    divide?: number
  }

  export type BoolFieldUpdateOperationsInput = {
    set?: boolean
  }

  export type DateTimeFieldUpdateOperationsInput = {
    set?: Date | string
  }

  export type UserIndexCreateNestedManyWithoutTenantInput = {
    create?: XOR<UserIndexCreateWithoutTenantInput, UserIndexUncheckedCreateWithoutTenantInput> | UserIndexCreateWithoutTenantInput[] | UserIndexUncheckedCreateWithoutTenantInput[]
    connectOrCreate?: UserIndexCreateOrConnectWithoutTenantInput | UserIndexCreateOrConnectWithoutTenantInput[]
    createMany?: UserIndexCreateManyTenantInputEnvelope
    connect?: UserIndexWhereUniqueInput | UserIndexWhereUniqueInput[]
  }

  export type TenantInvoiceCreateNestedManyWithoutTenantInput = {
    create?: XOR<TenantInvoiceCreateWithoutTenantInput, TenantInvoiceUncheckedCreateWithoutTenantInput> | TenantInvoiceCreateWithoutTenantInput[] | TenantInvoiceUncheckedCreateWithoutTenantInput[]
    connectOrCreate?: TenantInvoiceCreateOrConnectWithoutTenantInput | TenantInvoiceCreateOrConnectWithoutTenantInput[]
    createMany?: TenantInvoiceCreateManyTenantInputEnvelope
    connect?: TenantInvoiceWhereUniqueInput | TenantInvoiceWhereUniqueInput[]
  }

  export type UserIndexUncheckedCreateNestedManyWithoutTenantInput = {
    create?: XOR<UserIndexCreateWithoutTenantInput, UserIndexUncheckedCreateWithoutTenantInput> | UserIndexCreateWithoutTenantInput[] | UserIndexUncheckedCreateWithoutTenantInput[]
    connectOrCreate?: UserIndexCreateOrConnectWithoutTenantInput | UserIndexCreateOrConnectWithoutTenantInput[]
    createMany?: UserIndexCreateManyTenantInputEnvelope
    connect?: UserIndexWhereUniqueInput | UserIndexWhereUniqueInput[]
  }

  export type TenantInvoiceUncheckedCreateNestedManyWithoutTenantInput = {
    create?: XOR<TenantInvoiceCreateWithoutTenantInput, TenantInvoiceUncheckedCreateWithoutTenantInput> | TenantInvoiceCreateWithoutTenantInput[] | TenantInvoiceUncheckedCreateWithoutTenantInput[]
    connectOrCreate?: TenantInvoiceCreateOrConnectWithoutTenantInput | TenantInvoiceCreateOrConnectWithoutTenantInput[]
    createMany?: TenantInvoiceCreateManyTenantInputEnvelope
    connect?: TenantInvoiceWhereUniqueInput | TenantInvoiceWhereUniqueInput[]
  }

  export type NullableStringFieldUpdateOperationsInput = {
    set?: string | null
  }

  export type NullableDateTimeFieldUpdateOperationsInput = {
    set?: Date | string | null
  }

  export type UserIndexUpdateManyWithoutTenantNestedInput = {
    create?: XOR<UserIndexCreateWithoutTenantInput, UserIndexUncheckedCreateWithoutTenantInput> | UserIndexCreateWithoutTenantInput[] | UserIndexUncheckedCreateWithoutTenantInput[]
    connectOrCreate?: UserIndexCreateOrConnectWithoutTenantInput | UserIndexCreateOrConnectWithoutTenantInput[]
    upsert?: UserIndexUpsertWithWhereUniqueWithoutTenantInput | UserIndexUpsertWithWhereUniqueWithoutTenantInput[]
    createMany?: UserIndexCreateManyTenantInputEnvelope
    set?: UserIndexWhereUniqueInput | UserIndexWhereUniqueInput[]
    disconnect?: UserIndexWhereUniqueInput | UserIndexWhereUniqueInput[]
    delete?: UserIndexWhereUniqueInput | UserIndexWhereUniqueInput[]
    connect?: UserIndexWhereUniqueInput | UserIndexWhereUniqueInput[]
    update?: UserIndexUpdateWithWhereUniqueWithoutTenantInput | UserIndexUpdateWithWhereUniqueWithoutTenantInput[]
    updateMany?: UserIndexUpdateManyWithWhereWithoutTenantInput | UserIndexUpdateManyWithWhereWithoutTenantInput[]
    deleteMany?: UserIndexScalarWhereInput | UserIndexScalarWhereInput[]
  }

  export type TenantInvoiceUpdateManyWithoutTenantNestedInput = {
    create?: XOR<TenantInvoiceCreateWithoutTenantInput, TenantInvoiceUncheckedCreateWithoutTenantInput> | TenantInvoiceCreateWithoutTenantInput[] | TenantInvoiceUncheckedCreateWithoutTenantInput[]
    connectOrCreate?: TenantInvoiceCreateOrConnectWithoutTenantInput | TenantInvoiceCreateOrConnectWithoutTenantInput[]
    upsert?: TenantInvoiceUpsertWithWhereUniqueWithoutTenantInput | TenantInvoiceUpsertWithWhereUniqueWithoutTenantInput[]
    createMany?: TenantInvoiceCreateManyTenantInputEnvelope
    set?: TenantInvoiceWhereUniqueInput | TenantInvoiceWhereUniqueInput[]
    disconnect?: TenantInvoiceWhereUniqueInput | TenantInvoiceWhereUniqueInput[]
    delete?: TenantInvoiceWhereUniqueInput | TenantInvoiceWhereUniqueInput[]
    connect?: TenantInvoiceWhereUniqueInput | TenantInvoiceWhereUniqueInput[]
    update?: TenantInvoiceUpdateWithWhereUniqueWithoutTenantInput | TenantInvoiceUpdateWithWhereUniqueWithoutTenantInput[]
    updateMany?: TenantInvoiceUpdateManyWithWhereWithoutTenantInput | TenantInvoiceUpdateManyWithWhereWithoutTenantInput[]
    deleteMany?: TenantInvoiceScalarWhereInput | TenantInvoiceScalarWhereInput[]
  }

  export type UserIndexUncheckedUpdateManyWithoutTenantNestedInput = {
    create?: XOR<UserIndexCreateWithoutTenantInput, UserIndexUncheckedCreateWithoutTenantInput> | UserIndexCreateWithoutTenantInput[] | UserIndexUncheckedCreateWithoutTenantInput[]
    connectOrCreate?: UserIndexCreateOrConnectWithoutTenantInput | UserIndexCreateOrConnectWithoutTenantInput[]
    upsert?: UserIndexUpsertWithWhereUniqueWithoutTenantInput | UserIndexUpsertWithWhereUniqueWithoutTenantInput[]
    createMany?: UserIndexCreateManyTenantInputEnvelope
    set?: UserIndexWhereUniqueInput | UserIndexWhereUniqueInput[]
    disconnect?: UserIndexWhereUniqueInput | UserIndexWhereUniqueInput[]
    delete?: UserIndexWhereUniqueInput | UserIndexWhereUniqueInput[]
    connect?: UserIndexWhereUniqueInput | UserIndexWhereUniqueInput[]
    update?: UserIndexUpdateWithWhereUniqueWithoutTenantInput | UserIndexUpdateWithWhereUniqueWithoutTenantInput[]
    updateMany?: UserIndexUpdateManyWithWhereWithoutTenantInput | UserIndexUpdateManyWithWhereWithoutTenantInput[]
    deleteMany?: UserIndexScalarWhereInput | UserIndexScalarWhereInput[]
  }

  export type TenantInvoiceUncheckedUpdateManyWithoutTenantNestedInput = {
    create?: XOR<TenantInvoiceCreateWithoutTenantInput, TenantInvoiceUncheckedCreateWithoutTenantInput> | TenantInvoiceCreateWithoutTenantInput[] | TenantInvoiceUncheckedCreateWithoutTenantInput[]
    connectOrCreate?: TenantInvoiceCreateOrConnectWithoutTenantInput | TenantInvoiceCreateOrConnectWithoutTenantInput[]
    upsert?: TenantInvoiceUpsertWithWhereUniqueWithoutTenantInput | TenantInvoiceUpsertWithWhereUniqueWithoutTenantInput[]
    createMany?: TenantInvoiceCreateManyTenantInputEnvelope
    set?: TenantInvoiceWhereUniqueInput | TenantInvoiceWhereUniqueInput[]
    disconnect?: TenantInvoiceWhereUniqueInput | TenantInvoiceWhereUniqueInput[]
    delete?: TenantInvoiceWhereUniqueInput | TenantInvoiceWhereUniqueInput[]
    connect?: TenantInvoiceWhereUniqueInput | TenantInvoiceWhereUniqueInput[]
    update?: TenantInvoiceUpdateWithWhereUniqueWithoutTenantInput | TenantInvoiceUpdateWithWhereUniqueWithoutTenantInput[]
    updateMany?: TenantInvoiceUpdateManyWithWhereWithoutTenantInput | TenantInvoiceUpdateManyWithWhereWithoutTenantInput[]
    deleteMany?: TenantInvoiceScalarWhereInput | TenantInvoiceScalarWhereInput[]
  }

  export type TenantCreateNestedOneWithoutInvoicesInput = {
    create?: XOR<TenantCreateWithoutInvoicesInput, TenantUncheckedCreateWithoutInvoicesInput>
    connectOrCreate?: TenantCreateOrConnectWithoutInvoicesInput
    connect?: TenantWhereUniqueInput
  }

  export type TenantPaymentCreateNestedManyWithoutInvoiceInput = {
    create?: XOR<TenantPaymentCreateWithoutInvoiceInput, TenantPaymentUncheckedCreateWithoutInvoiceInput> | TenantPaymentCreateWithoutInvoiceInput[] | TenantPaymentUncheckedCreateWithoutInvoiceInput[]
    connectOrCreate?: TenantPaymentCreateOrConnectWithoutInvoiceInput | TenantPaymentCreateOrConnectWithoutInvoiceInput[]
    createMany?: TenantPaymentCreateManyInvoiceInputEnvelope
    connect?: TenantPaymentWhereUniqueInput | TenantPaymentWhereUniqueInput[]
  }

  export type TenantPaymentUncheckedCreateNestedManyWithoutInvoiceInput = {
    create?: XOR<TenantPaymentCreateWithoutInvoiceInput, TenantPaymentUncheckedCreateWithoutInvoiceInput> | TenantPaymentCreateWithoutInvoiceInput[] | TenantPaymentUncheckedCreateWithoutInvoiceInput[]
    connectOrCreate?: TenantPaymentCreateOrConnectWithoutInvoiceInput | TenantPaymentCreateOrConnectWithoutInvoiceInput[]
    createMany?: TenantPaymentCreateManyInvoiceInputEnvelope
    connect?: TenantPaymentWhereUniqueInput | TenantPaymentWhereUniqueInput[]
  }

  export type TenantUpdateOneRequiredWithoutInvoicesNestedInput = {
    create?: XOR<TenantCreateWithoutInvoicesInput, TenantUncheckedCreateWithoutInvoicesInput>
    connectOrCreate?: TenantCreateOrConnectWithoutInvoicesInput
    upsert?: TenantUpsertWithoutInvoicesInput
    connect?: TenantWhereUniqueInput
    update?: XOR<XOR<TenantUpdateToOneWithWhereWithoutInvoicesInput, TenantUpdateWithoutInvoicesInput>, TenantUncheckedUpdateWithoutInvoicesInput>
  }

  export type TenantPaymentUpdateManyWithoutInvoiceNestedInput = {
    create?: XOR<TenantPaymentCreateWithoutInvoiceInput, TenantPaymentUncheckedCreateWithoutInvoiceInput> | TenantPaymentCreateWithoutInvoiceInput[] | TenantPaymentUncheckedCreateWithoutInvoiceInput[]
    connectOrCreate?: TenantPaymentCreateOrConnectWithoutInvoiceInput | TenantPaymentCreateOrConnectWithoutInvoiceInput[]
    upsert?: TenantPaymentUpsertWithWhereUniqueWithoutInvoiceInput | TenantPaymentUpsertWithWhereUniqueWithoutInvoiceInput[]
    createMany?: TenantPaymentCreateManyInvoiceInputEnvelope
    set?: TenantPaymentWhereUniqueInput | TenantPaymentWhereUniqueInput[]
    disconnect?: TenantPaymentWhereUniqueInput | TenantPaymentWhereUniqueInput[]
    delete?: TenantPaymentWhereUniqueInput | TenantPaymentWhereUniqueInput[]
    connect?: TenantPaymentWhereUniqueInput | TenantPaymentWhereUniqueInput[]
    update?: TenantPaymentUpdateWithWhereUniqueWithoutInvoiceInput | TenantPaymentUpdateWithWhereUniqueWithoutInvoiceInput[]
    updateMany?: TenantPaymentUpdateManyWithWhereWithoutInvoiceInput | TenantPaymentUpdateManyWithWhereWithoutInvoiceInput[]
    deleteMany?: TenantPaymentScalarWhereInput | TenantPaymentScalarWhereInput[]
  }

  export type TenantPaymentUncheckedUpdateManyWithoutInvoiceNestedInput = {
    create?: XOR<TenantPaymentCreateWithoutInvoiceInput, TenantPaymentUncheckedCreateWithoutInvoiceInput> | TenantPaymentCreateWithoutInvoiceInput[] | TenantPaymentUncheckedCreateWithoutInvoiceInput[]
    connectOrCreate?: TenantPaymentCreateOrConnectWithoutInvoiceInput | TenantPaymentCreateOrConnectWithoutInvoiceInput[]
    upsert?: TenantPaymentUpsertWithWhereUniqueWithoutInvoiceInput | TenantPaymentUpsertWithWhereUniqueWithoutInvoiceInput[]
    createMany?: TenantPaymentCreateManyInvoiceInputEnvelope
    set?: TenantPaymentWhereUniqueInput | TenantPaymentWhereUniqueInput[]
    disconnect?: TenantPaymentWhereUniqueInput | TenantPaymentWhereUniqueInput[]
    delete?: TenantPaymentWhereUniqueInput | TenantPaymentWhereUniqueInput[]
    connect?: TenantPaymentWhereUniqueInput | TenantPaymentWhereUniqueInput[]
    update?: TenantPaymentUpdateWithWhereUniqueWithoutInvoiceInput | TenantPaymentUpdateWithWhereUniqueWithoutInvoiceInput[]
    updateMany?: TenantPaymentUpdateManyWithWhereWithoutInvoiceInput | TenantPaymentUpdateManyWithWhereWithoutInvoiceInput[]
    deleteMany?: TenantPaymentScalarWhereInput | TenantPaymentScalarWhereInput[]
  }

  export type TenantInvoiceCreateNestedOneWithoutPaymentsInput = {
    create?: XOR<TenantInvoiceCreateWithoutPaymentsInput, TenantInvoiceUncheckedCreateWithoutPaymentsInput>
    connectOrCreate?: TenantInvoiceCreateOrConnectWithoutPaymentsInput
    connect?: TenantInvoiceWhereUniqueInput
  }

  export type TenantInvoiceUpdateOneRequiredWithoutPaymentsNestedInput = {
    create?: XOR<TenantInvoiceCreateWithoutPaymentsInput, TenantInvoiceUncheckedCreateWithoutPaymentsInput>
    connectOrCreate?: TenantInvoiceCreateOrConnectWithoutPaymentsInput
    upsert?: TenantInvoiceUpsertWithoutPaymentsInput
    connect?: TenantInvoiceWhereUniqueInput
    update?: XOR<XOR<TenantInvoiceUpdateToOneWithWhereWithoutPaymentsInput, TenantInvoiceUpdateWithoutPaymentsInput>, TenantInvoiceUncheckedUpdateWithoutPaymentsInput>
  }

  export type TenantCreateNestedOneWithoutIndexEntriesInput = {
    create?: XOR<TenantCreateWithoutIndexEntriesInput, TenantUncheckedCreateWithoutIndexEntriesInput>
    connectOrCreate?: TenantCreateOrConnectWithoutIndexEntriesInput
    connect?: TenantWhereUniqueInput
  }

  export type TenantUpdateOneRequiredWithoutIndexEntriesNestedInput = {
    create?: XOR<TenantCreateWithoutIndexEntriesInput, TenantUncheckedCreateWithoutIndexEntriesInput>
    connectOrCreate?: TenantCreateOrConnectWithoutIndexEntriesInput
    upsert?: TenantUpsertWithoutIndexEntriesInput
    connect?: TenantWhereUniqueInput
    update?: XOR<XOR<TenantUpdateToOneWithWhereWithoutIndexEntriesInput, TenantUpdateWithoutIndexEntriesInput>, TenantUncheckedUpdateWithoutIndexEntriesInput>
  }

  export type NestedStringFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel>
    in?: string[] | ListStringFieldRefInput<$PrismaModel>
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel>
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    not?: NestedStringFilter<$PrismaModel> | string
  }

  export type NestedIntFilter<$PrismaModel = never> = {
    equals?: number | IntFieldRefInput<$PrismaModel>
    in?: number[] | ListIntFieldRefInput<$PrismaModel>
    notIn?: number[] | ListIntFieldRefInput<$PrismaModel>
    lt?: number | IntFieldRefInput<$PrismaModel>
    lte?: number | IntFieldRefInput<$PrismaModel>
    gt?: number | IntFieldRefInput<$PrismaModel>
    gte?: number | IntFieldRefInput<$PrismaModel>
    not?: NestedIntFilter<$PrismaModel> | number
  }

  export type NestedIntNullableFilter<$PrismaModel = never> = {
    equals?: number | IntFieldRefInput<$PrismaModel> | null
    in?: number[] | ListIntFieldRefInput<$PrismaModel> | null
    notIn?: number[] | ListIntFieldRefInput<$PrismaModel> | null
    lt?: number | IntFieldRefInput<$PrismaModel>
    lte?: number | IntFieldRefInput<$PrismaModel>
    gt?: number | IntFieldRefInput<$PrismaModel>
    gte?: number | IntFieldRefInput<$PrismaModel>
    not?: NestedIntNullableFilter<$PrismaModel> | number | null
  }

  export type NestedBoolFilter<$PrismaModel = never> = {
    equals?: boolean | BooleanFieldRefInput<$PrismaModel>
    not?: NestedBoolFilter<$PrismaModel> | boolean
  }

  export type NestedDateTimeFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeFilter<$PrismaModel> | Date | string
  }

  export type NestedStringWithAggregatesFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel>
    in?: string[] | ListStringFieldRefInput<$PrismaModel>
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel>
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    not?: NestedStringWithAggregatesFilter<$PrismaModel> | string
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedStringFilter<$PrismaModel>
    _max?: NestedStringFilter<$PrismaModel>
  }

  export type NestedIntWithAggregatesFilter<$PrismaModel = never> = {
    equals?: number | IntFieldRefInput<$PrismaModel>
    in?: number[] | ListIntFieldRefInput<$PrismaModel>
    notIn?: number[] | ListIntFieldRefInput<$PrismaModel>
    lt?: number | IntFieldRefInput<$PrismaModel>
    lte?: number | IntFieldRefInput<$PrismaModel>
    gt?: number | IntFieldRefInput<$PrismaModel>
    gte?: number | IntFieldRefInput<$PrismaModel>
    not?: NestedIntWithAggregatesFilter<$PrismaModel> | number
    _count?: NestedIntFilter<$PrismaModel>
    _avg?: NestedFloatFilter<$PrismaModel>
    _sum?: NestedIntFilter<$PrismaModel>
    _min?: NestedIntFilter<$PrismaModel>
    _max?: NestedIntFilter<$PrismaModel>
  }

  export type NestedFloatFilter<$PrismaModel = never> = {
    equals?: number | FloatFieldRefInput<$PrismaModel>
    in?: number[] | ListFloatFieldRefInput<$PrismaModel>
    notIn?: number[] | ListFloatFieldRefInput<$PrismaModel>
    lt?: number | FloatFieldRefInput<$PrismaModel>
    lte?: number | FloatFieldRefInput<$PrismaModel>
    gt?: number | FloatFieldRefInput<$PrismaModel>
    gte?: number | FloatFieldRefInput<$PrismaModel>
    not?: NestedFloatFilter<$PrismaModel> | number
  }

  export type NestedIntNullableWithAggregatesFilter<$PrismaModel = never> = {
    equals?: number | IntFieldRefInput<$PrismaModel> | null
    in?: number[] | ListIntFieldRefInput<$PrismaModel> | null
    notIn?: number[] | ListIntFieldRefInput<$PrismaModel> | null
    lt?: number | IntFieldRefInput<$PrismaModel>
    lte?: number | IntFieldRefInput<$PrismaModel>
    gt?: number | IntFieldRefInput<$PrismaModel>
    gte?: number | IntFieldRefInput<$PrismaModel>
    not?: NestedIntNullableWithAggregatesFilter<$PrismaModel> | number | null
    _count?: NestedIntNullableFilter<$PrismaModel>
    _avg?: NestedFloatNullableFilter<$PrismaModel>
    _sum?: NestedIntNullableFilter<$PrismaModel>
    _min?: NestedIntNullableFilter<$PrismaModel>
    _max?: NestedIntNullableFilter<$PrismaModel>
  }

  export type NestedFloatNullableFilter<$PrismaModel = never> = {
    equals?: number | FloatFieldRefInput<$PrismaModel> | null
    in?: number[] | ListFloatFieldRefInput<$PrismaModel> | null
    notIn?: number[] | ListFloatFieldRefInput<$PrismaModel> | null
    lt?: number | FloatFieldRefInput<$PrismaModel>
    lte?: number | FloatFieldRefInput<$PrismaModel>
    gt?: number | FloatFieldRefInput<$PrismaModel>
    gte?: number | FloatFieldRefInput<$PrismaModel>
    not?: NestedFloatNullableFilter<$PrismaModel> | number | null
  }

  export type NestedBoolWithAggregatesFilter<$PrismaModel = never> = {
    equals?: boolean | BooleanFieldRefInput<$PrismaModel>
    not?: NestedBoolWithAggregatesFilter<$PrismaModel> | boolean
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedBoolFilter<$PrismaModel>
    _max?: NestedBoolFilter<$PrismaModel>
  }

  export type NestedDateTimeWithAggregatesFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeWithAggregatesFilter<$PrismaModel> | Date | string
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedDateTimeFilter<$PrismaModel>
    _max?: NestedDateTimeFilter<$PrismaModel>
  }

  export type NestedStringNullableFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel> | null
    in?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    not?: NestedStringNullableFilter<$PrismaModel> | string | null
  }

  export type NestedDateTimeNullableFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel> | null
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel> | null
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel> | null
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeNullableFilter<$PrismaModel> | Date | string | null
  }

  export type NestedStringNullableWithAggregatesFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel> | null
    in?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    not?: NestedStringNullableWithAggregatesFilter<$PrismaModel> | string | null
    _count?: NestedIntNullableFilter<$PrismaModel>
    _min?: NestedStringNullableFilter<$PrismaModel>
    _max?: NestedStringNullableFilter<$PrismaModel>
  }

  export type NestedDateTimeNullableWithAggregatesFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel> | null
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel> | null
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel> | null
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeNullableWithAggregatesFilter<$PrismaModel> | Date | string | null
    _count?: NestedIntNullableFilter<$PrismaModel>
    _min?: NestedDateTimeNullableFilter<$PrismaModel>
    _max?: NestedDateTimeNullableFilter<$PrismaModel>
  }

  export type UserIndexCreateWithoutTenantInput = {
    id?: string
    email: string
    userId?: string | null
    role?: string | null
    createdAt?: Date | string
  }

  export type UserIndexUncheckedCreateWithoutTenantInput = {
    id?: string
    email: string
    userId?: string | null
    role?: string | null
    createdAt?: Date | string
  }

  export type UserIndexCreateOrConnectWithoutTenantInput = {
    where: UserIndexWhereUniqueInput
    create: XOR<UserIndexCreateWithoutTenantInput, UserIndexUncheckedCreateWithoutTenantInput>
  }

  export type UserIndexCreateManyTenantInputEnvelope = {
    data: UserIndexCreateManyTenantInput | UserIndexCreateManyTenantInput[]
    skipDuplicates?: boolean
  }

  export type TenantInvoiceCreateWithoutTenantInput = {
    id?: string
    number: string
    planCode: string
    termLabel: string
    studentCount: number
    amountCents: number
    status?: string
    dueAt?: Date | string | null
    paidAt?: Date | string | null
    note?: string | null
    createdAt?: Date | string
    payments?: TenantPaymentCreateNestedManyWithoutInvoiceInput
  }

  export type TenantInvoiceUncheckedCreateWithoutTenantInput = {
    id?: string
    number: string
    planCode: string
    termLabel: string
    studentCount: number
    amountCents: number
    status?: string
    dueAt?: Date | string | null
    paidAt?: Date | string | null
    note?: string | null
    createdAt?: Date | string
    payments?: TenantPaymentUncheckedCreateNestedManyWithoutInvoiceInput
  }

  export type TenantInvoiceCreateOrConnectWithoutTenantInput = {
    where: TenantInvoiceWhereUniqueInput
    create: XOR<TenantInvoiceCreateWithoutTenantInput, TenantInvoiceUncheckedCreateWithoutTenantInput>
  }

  export type TenantInvoiceCreateManyTenantInputEnvelope = {
    data: TenantInvoiceCreateManyTenantInput | TenantInvoiceCreateManyTenantInput[]
    skipDuplicates?: boolean
  }

  export type UserIndexUpsertWithWhereUniqueWithoutTenantInput = {
    where: UserIndexWhereUniqueInput
    update: XOR<UserIndexUpdateWithoutTenantInput, UserIndexUncheckedUpdateWithoutTenantInput>
    create: XOR<UserIndexCreateWithoutTenantInput, UserIndexUncheckedCreateWithoutTenantInput>
  }

  export type UserIndexUpdateWithWhereUniqueWithoutTenantInput = {
    where: UserIndexWhereUniqueInput
    data: XOR<UserIndexUpdateWithoutTenantInput, UserIndexUncheckedUpdateWithoutTenantInput>
  }

  export type UserIndexUpdateManyWithWhereWithoutTenantInput = {
    where: UserIndexScalarWhereInput
    data: XOR<UserIndexUpdateManyMutationInput, UserIndexUncheckedUpdateManyWithoutTenantInput>
  }

  export type UserIndexScalarWhereInput = {
    AND?: UserIndexScalarWhereInput | UserIndexScalarWhereInput[]
    OR?: UserIndexScalarWhereInput[]
    NOT?: UserIndexScalarWhereInput | UserIndexScalarWhereInput[]
    id?: StringFilter<"UserIndex"> | string
    email?: StringFilter<"UserIndex"> | string
    tenantId?: StringFilter<"UserIndex"> | string
    userId?: StringNullableFilter<"UserIndex"> | string | null
    role?: StringNullableFilter<"UserIndex"> | string | null
    createdAt?: DateTimeFilter<"UserIndex"> | Date | string
  }

  export type TenantInvoiceUpsertWithWhereUniqueWithoutTenantInput = {
    where: TenantInvoiceWhereUniqueInput
    update: XOR<TenantInvoiceUpdateWithoutTenantInput, TenantInvoiceUncheckedUpdateWithoutTenantInput>
    create: XOR<TenantInvoiceCreateWithoutTenantInput, TenantInvoiceUncheckedCreateWithoutTenantInput>
  }

  export type TenantInvoiceUpdateWithWhereUniqueWithoutTenantInput = {
    where: TenantInvoiceWhereUniqueInput
    data: XOR<TenantInvoiceUpdateWithoutTenantInput, TenantInvoiceUncheckedUpdateWithoutTenantInput>
  }

  export type TenantInvoiceUpdateManyWithWhereWithoutTenantInput = {
    where: TenantInvoiceScalarWhereInput
    data: XOR<TenantInvoiceUpdateManyMutationInput, TenantInvoiceUncheckedUpdateManyWithoutTenantInput>
  }

  export type TenantInvoiceScalarWhereInput = {
    AND?: TenantInvoiceScalarWhereInput | TenantInvoiceScalarWhereInput[]
    OR?: TenantInvoiceScalarWhereInput[]
    NOT?: TenantInvoiceScalarWhereInput | TenantInvoiceScalarWhereInput[]
    id?: StringFilter<"TenantInvoice"> | string
    number?: StringFilter<"TenantInvoice"> | string
    tenantId?: StringFilter<"TenantInvoice"> | string
    planCode?: StringFilter<"TenantInvoice"> | string
    termLabel?: StringFilter<"TenantInvoice"> | string
    studentCount?: IntFilter<"TenantInvoice"> | number
    amountCents?: IntFilter<"TenantInvoice"> | number
    status?: StringFilter<"TenantInvoice"> | string
    dueAt?: DateTimeNullableFilter<"TenantInvoice"> | Date | string | null
    paidAt?: DateTimeNullableFilter<"TenantInvoice"> | Date | string | null
    note?: StringNullableFilter<"TenantInvoice"> | string | null
    createdAt?: DateTimeFilter<"TenantInvoice"> | Date | string
  }

  export type TenantCreateWithoutInvoicesInput = {
    id?: string
    slug: string
    name: string
    dbName: string
    kind?: string
    status?: string
    planCode: string
    adminName: string
    adminEmail: string
    adminPhone?: string | null
    town?: string | null
    region?: string | null
    trialStart?: Date | string | null
    trialEnd?: Date | string | null
    createdAt?: Date | string
    updatedAt?: Date | string
    indexEntries?: UserIndexCreateNestedManyWithoutTenantInput
  }

  export type TenantUncheckedCreateWithoutInvoicesInput = {
    id?: string
    slug: string
    name: string
    dbName: string
    kind?: string
    status?: string
    planCode: string
    adminName: string
    adminEmail: string
    adminPhone?: string | null
    town?: string | null
    region?: string | null
    trialStart?: Date | string | null
    trialEnd?: Date | string | null
    createdAt?: Date | string
    updatedAt?: Date | string
    indexEntries?: UserIndexUncheckedCreateNestedManyWithoutTenantInput
  }

  export type TenantCreateOrConnectWithoutInvoicesInput = {
    where: TenantWhereUniqueInput
    create: XOR<TenantCreateWithoutInvoicesInput, TenantUncheckedCreateWithoutInvoicesInput>
  }

  export type TenantPaymentCreateWithoutInvoiceInput = {
    id?: string
    amountCents: number
    channel: string
    reference?: string | null
    recordedBy: string
    recordedAt?: Date | string
  }

  export type TenantPaymentUncheckedCreateWithoutInvoiceInput = {
    id?: string
    amountCents: number
    channel: string
    reference?: string | null
    recordedBy: string
    recordedAt?: Date | string
  }

  export type TenantPaymentCreateOrConnectWithoutInvoiceInput = {
    where: TenantPaymentWhereUniqueInput
    create: XOR<TenantPaymentCreateWithoutInvoiceInput, TenantPaymentUncheckedCreateWithoutInvoiceInput>
  }

  export type TenantPaymentCreateManyInvoiceInputEnvelope = {
    data: TenantPaymentCreateManyInvoiceInput | TenantPaymentCreateManyInvoiceInput[]
    skipDuplicates?: boolean
  }

  export type TenantUpsertWithoutInvoicesInput = {
    update: XOR<TenantUpdateWithoutInvoicesInput, TenantUncheckedUpdateWithoutInvoicesInput>
    create: XOR<TenantCreateWithoutInvoicesInput, TenantUncheckedCreateWithoutInvoicesInput>
    where?: TenantWhereInput
  }

  export type TenantUpdateToOneWithWhereWithoutInvoicesInput = {
    where?: TenantWhereInput
    data: XOR<TenantUpdateWithoutInvoicesInput, TenantUncheckedUpdateWithoutInvoicesInput>
  }

  export type TenantUpdateWithoutInvoicesInput = {
    id?: StringFieldUpdateOperationsInput | string
    slug?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    dbName?: StringFieldUpdateOperationsInput | string
    kind?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    planCode?: StringFieldUpdateOperationsInput | string
    adminName?: StringFieldUpdateOperationsInput | string
    adminEmail?: StringFieldUpdateOperationsInput | string
    adminPhone?: NullableStringFieldUpdateOperationsInput | string | null
    town?: NullableStringFieldUpdateOperationsInput | string | null
    region?: NullableStringFieldUpdateOperationsInput | string | null
    trialStart?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    trialEnd?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    indexEntries?: UserIndexUpdateManyWithoutTenantNestedInput
  }

  export type TenantUncheckedUpdateWithoutInvoicesInput = {
    id?: StringFieldUpdateOperationsInput | string
    slug?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    dbName?: StringFieldUpdateOperationsInput | string
    kind?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    planCode?: StringFieldUpdateOperationsInput | string
    adminName?: StringFieldUpdateOperationsInput | string
    adminEmail?: StringFieldUpdateOperationsInput | string
    adminPhone?: NullableStringFieldUpdateOperationsInput | string | null
    town?: NullableStringFieldUpdateOperationsInput | string | null
    region?: NullableStringFieldUpdateOperationsInput | string | null
    trialStart?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    trialEnd?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    indexEntries?: UserIndexUncheckedUpdateManyWithoutTenantNestedInput
  }

  export type TenantPaymentUpsertWithWhereUniqueWithoutInvoiceInput = {
    where: TenantPaymentWhereUniqueInput
    update: XOR<TenantPaymentUpdateWithoutInvoiceInput, TenantPaymentUncheckedUpdateWithoutInvoiceInput>
    create: XOR<TenantPaymentCreateWithoutInvoiceInput, TenantPaymentUncheckedCreateWithoutInvoiceInput>
  }

  export type TenantPaymentUpdateWithWhereUniqueWithoutInvoiceInput = {
    where: TenantPaymentWhereUniqueInput
    data: XOR<TenantPaymentUpdateWithoutInvoiceInput, TenantPaymentUncheckedUpdateWithoutInvoiceInput>
  }

  export type TenantPaymentUpdateManyWithWhereWithoutInvoiceInput = {
    where: TenantPaymentScalarWhereInput
    data: XOR<TenantPaymentUpdateManyMutationInput, TenantPaymentUncheckedUpdateManyWithoutInvoiceInput>
  }

  export type TenantPaymentScalarWhereInput = {
    AND?: TenantPaymentScalarWhereInput | TenantPaymentScalarWhereInput[]
    OR?: TenantPaymentScalarWhereInput[]
    NOT?: TenantPaymentScalarWhereInput | TenantPaymentScalarWhereInput[]
    id?: StringFilter<"TenantPayment"> | string
    invoiceId?: StringFilter<"TenantPayment"> | string
    amountCents?: IntFilter<"TenantPayment"> | number
    channel?: StringFilter<"TenantPayment"> | string
    reference?: StringNullableFilter<"TenantPayment"> | string | null
    recordedBy?: StringFilter<"TenantPayment"> | string
    recordedAt?: DateTimeFilter<"TenantPayment"> | Date | string
  }

  export type TenantInvoiceCreateWithoutPaymentsInput = {
    id?: string
    number: string
    planCode: string
    termLabel: string
    studentCount: number
    amountCents: number
    status?: string
    dueAt?: Date | string | null
    paidAt?: Date | string | null
    note?: string | null
    createdAt?: Date | string
    tenant: TenantCreateNestedOneWithoutInvoicesInput
  }

  export type TenantInvoiceUncheckedCreateWithoutPaymentsInput = {
    id?: string
    number: string
    tenantId: string
    planCode: string
    termLabel: string
    studentCount: number
    amountCents: number
    status?: string
    dueAt?: Date | string | null
    paidAt?: Date | string | null
    note?: string | null
    createdAt?: Date | string
  }

  export type TenantInvoiceCreateOrConnectWithoutPaymentsInput = {
    where: TenantInvoiceWhereUniqueInput
    create: XOR<TenantInvoiceCreateWithoutPaymentsInput, TenantInvoiceUncheckedCreateWithoutPaymentsInput>
  }

  export type TenantInvoiceUpsertWithoutPaymentsInput = {
    update: XOR<TenantInvoiceUpdateWithoutPaymentsInput, TenantInvoiceUncheckedUpdateWithoutPaymentsInput>
    create: XOR<TenantInvoiceCreateWithoutPaymentsInput, TenantInvoiceUncheckedCreateWithoutPaymentsInput>
    where?: TenantInvoiceWhereInput
  }

  export type TenantInvoiceUpdateToOneWithWhereWithoutPaymentsInput = {
    where?: TenantInvoiceWhereInput
    data: XOR<TenantInvoiceUpdateWithoutPaymentsInput, TenantInvoiceUncheckedUpdateWithoutPaymentsInput>
  }

  export type TenantInvoiceUpdateWithoutPaymentsInput = {
    id?: StringFieldUpdateOperationsInput | string
    number?: StringFieldUpdateOperationsInput | string
    planCode?: StringFieldUpdateOperationsInput | string
    termLabel?: StringFieldUpdateOperationsInput | string
    studentCount?: IntFieldUpdateOperationsInput | number
    amountCents?: IntFieldUpdateOperationsInput | number
    status?: StringFieldUpdateOperationsInput | string
    dueAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    paidAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    note?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    tenant?: TenantUpdateOneRequiredWithoutInvoicesNestedInput
  }

  export type TenantInvoiceUncheckedUpdateWithoutPaymentsInput = {
    id?: StringFieldUpdateOperationsInput | string
    number?: StringFieldUpdateOperationsInput | string
    tenantId?: StringFieldUpdateOperationsInput | string
    planCode?: StringFieldUpdateOperationsInput | string
    termLabel?: StringFieldUpdateOperationsInput | string
    studentCount?: IntFieldUpdateOperationsInput | number
    amountCents?: IntFieldUpdateOperationsInput | number
    status?: StringFieldUpdateOperationsInput | string
    dueAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    paidAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    note?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type TenantCreateWithoutIndexEntriesInput = {
    id?: string
    slug: string
    name: string
    dbName: string
    kind?: string
    status?: string
    planCode: string
    adminName: string
    adminEmail: string
    adminPhone?: string | null
    town?: string | null
    region?: string | null
    trialStart?: Date | string | null
    trialEnd?: Date | string | null
    createdAt?: Date | string
    updatedAt?: Date | string
    invoices?: TenantInvoiceCreateNestedManyWithoutTenantInput
  }

  export type TenantUncheckedCreateWithoutIndexEntriesInput = {
    id?: string
    slug: string
    name: string
    dbName: string
    kind?: string
    status?: string
    planCode: string
    adminName: string
    adminEmail: string
    adminPhone?: string | null
    town?: string | null
    region?: string | null
    trialStart?: Date | string | null
    trialEnd?: Date | string | null
    createdAt?: Date | string
    updatedAt?: Date | string
    invoices?: TenantInvoiceUncheckedCreateNestedManyWithoutTenantInput
  }

  export type TenantCreateOrConnectWithoutIndexEntriesInput = {
    where: TenantWhereUniqueInput
    create: XOR<TenantCreateWithoutIndexEntriesInput, TenantUncheckedCreateWithoutIndexEntriesInput>
  }

  export type TenantUpsertWithoutIndexEntriesInput = {
    update: XOR<TenantUpdateWithoutIndexEntriesInput, TenantUncheckedUpdateWithoutIndexEntriesInput>
    create: XOR<TenantCreateWithoutIndexEntriesInput, TenantUncheckedCreateWithoutIndexEntriesInput>
    where?: TenantWhereInput
  }

  export type TenantUpdateToOneWithWhereWithoutIndexEntriesInput = {
    where?: TenantWhereInput
    data: XOR<TenantUpdateWithoutIndexEntriesInput, TenantUncheckedUpdateWithoutIndexEntriesInput>
  }

  export type TenantUpdateWithoutIndexEntriesInput = {
    id?: StringFieldUpdateOperationsInput | string
    slug?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    dbName?: StringFieldUpdateOperationsInput | string
    kind?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    planCode?: StringFieldUpdateOperationsInput | string
    adminName?: StringFieldUpdateOperationsInput | string
    adminEmail?: StringFieldUpdateOperationsInput | string
    adminPhone?: NullableStringFieldUpdateOperationsInput | string | null
    town?: NullableStringFieldUpdateOperationsInput | string | null
    region?: NullableStringFieldUpdateOperationsInput | string | null
    trialStart?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    trialEnd?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    invoices?: TenantInvoiceUpdateManyWithoutTenantNestedInput
  }

  export type TenantUncheckedUpdateWithoutIndexEntriesInput = {
    id?: StringFieldUpdateOperationsInput | string
    slug?: StringFieldUpdateOperationsInput | string
    name?: StringFieldUpdateOperationsInput | string
    dbName?: StringFieldUpdateOperationsInput | string
    kind?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    planCode?: StringFieldUpdateOperationsInput | string
    adminName?: StringFieldUpdateOperationsInput | string
    adminEmail?: StringFieldUpdateOperationsInput | string
    adminPhone?: NullableStringFieldUpdateOperationsInput | string | null
    town?: NullableStringFieldUpdateOperationsInput | string | null
    region?: NullableStringFieldUpdateOperationsInput | string | null
    trialStart?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    trialEnd?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    invoices?: TenantInvoiceUncheckedUpdateManyWithoutTenantNestedInput
  }

  export type UserIndexCreateManyTenantInput = {
    id?: string
    email: string
    userId?: string | null
    role?: string | null
    createdAt?: Date | string
  }

  export type TenantInvoiceCreateManyTenantInput = {
    id?: string
    number: string
    planCode: string
    termLabel: string
    studentCount: number
    amountCents: number
    status?: string
    dueAt?: Date | string | null
    paidAt?: Date | string | null
    note?: string | null
    createdAt?: Date | string
  }

  export type UserIndexUpdateWithoutTenantInput = {
    id?: StringFieldUpdateOperationsInput | string
    email?: StringFieldUpdateOperationsInput | string
    userId?: NullableStringFieldUpdateOperationsInput | string | null
    role?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type UserIndexUncheckedUpdateWithoutTenantInput = {
    id?: StringFieldUpdateOperationsInput | string
    email?: StringFieldUpdateOperationsInput | string
    userId?: NullableStringFieldUpdateOperationsInput | string | null
    role?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type UserIndexUncheckedUpdateManyWithoutTenantInput = {
    id?: StringFieldUpdateOperationsInput | string
    email?: StringFieldUpdateOperationsInput | string
    userId?: NullableStringFieldUpdateOperationsInput | string | null
    role?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type TenantInvoiceUpdateWithoutTenantInput = {
    id?: StringFieldUpdateOperationsInput | string
    number?: StringFieldUpdateOperationsInput | string
    planCode?: StringFieldUpdateOperationsInput | string
    termLabel?: StringFieldUpdateOperationsInput | string
    studentCount?: IntFieldUpdateOperationsInput | number
    amountCents?: IntFieldUpdateOperationsInput | number
    status?: StringFieldUpdateOperationsInput | string
    dueAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    paidAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    note?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    payments?: TenantPaymentUpdateManyWithoutInvoiceNestedInput
  }

  export type TenantInvoiceUncheckedUpdateWithoutTenantInput = {
    id?: StringFieldUpdateOperationsInput | string
    number?: StringFieldUpdateOperationsInput | string
    planCode?: StringFieldUpdateOperationsInput | string
    termLabel?: StringFieldUpdateOperationsInput | string
    studentCount?: IntFieldUpdateOperationsInput | number
    amountCents?: IntFieldUpdateOperationsInput | number
    status?: StringFieldUpdateOperationsInput | string
    dueAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    paidAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    note?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    payments?: TenantPaymentUncheckedUpdateManyWithoutInvoiceNestedInput
  }

  export type TenantInvoiceUncheckedUpdateManyWithoutTenantInput = {
    id?: StringFieldUpdateOperationsInput | string
    number?: StringFieldUpdateOperationsInput | string
    planCode?: StringFieldUpdateOperationsInput | string
    termLabel?: StringFieldUpdateOperationsInput | string
    studentCount?: IntFieldUpdateOperationsInput | number
    amountCents?: IntFieldUpdateOperationsInput | number
    status?: StringFieldUpdateOperationsInput | string
    dueAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    paidAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    note?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type TenantPaymentCreateManyInvoiceInput = {
    id?: string
    amountCents: number
    channel: string
    reference?: string | null
    recordedBy: string
    recordedAt?: Date | string
  }

  export type TenantPaymentUpdateWithoutInvoiceInput = {
    id?: StringFieldUpdateOperationsInput | string
    amountCents?: IntFieldUpdateOperationsInput | number
    channel?: StringFieldUpdateOperationsInput | string
    reference?: NullableStringFieldUpdateOperationsInput | string | null
    recordedBy?: StringFieldUpdateOperationsInput | string
    recordedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type TenantPaymentUncheckedUpdateWithoutInvoiceInput = {
    id?: StringFieldUpdateOperationsInput | string
    amountCents?: IntFieldUpdateOperationsInput | number
    channel?: StringFieldUpdateOperationsInput | string
    reference?: NullableStringFieldUpdateOperationsInput | string | null
    recordedBy?: StringFieldUpdateOperationsInput | string
    recordedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type TenantPaymentUncheckedUpdateManyWithoutInvoiceInput = {
    id?: StringFieldUpdateOperationsInput | string
    amountCents?: IntFieldUpdateOperationsInput | number
    channel?: StringFieldUpdateOperationsInput | string
    reference?: NullableStringFieldUpdateOperationsInput | string | null
    recordedBy?: StringFieldUpdateOperationsInput | string
    recordedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }



  /**
   * Batch Payload for updateMany & deleteMany & createMany
   */

  export type BatchPayload = {
    count: number
  }

  /**
   * DMMF
   */
  export const dmmf: runtime.BaseDMMF
}