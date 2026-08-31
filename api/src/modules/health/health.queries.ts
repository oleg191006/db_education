/** Types generated for queries found in "src/modules/health/health.sql" */
import { PreparedQuery } from '@pgtyped/runtime';

/** 'CheckDatabase' parameters type */
export type ICheckDatabaseParams = void;

/** 'CheckDatabase' return type */
export interface ICheckDatabaseResult {
  role: string | null;
  schema_version: number | null;
  server_version: string | null;
  started_at: Date | null;
}

/** 'CheckDatabase' query type */
export interface ICheckDatabaseQuery {
  params: ICheckDatabaseParams;
  result: ICheckDatabaseResult;
}

const checkDatabaseIR: any = {"usedParamSet":{},"params":[],"statement":"                                                                                                                                                                                                                                                                                                                                                                                                                                \nSELECT current_user                       AS role,\n       current_setting('server_version')  AS server_version,\n       pg_postmaster_start_time()         AS started_at,\n       (SELECT max(version) FROM schema_migrations) AS schema_version"};

/**
 * Query generated from SQL:
 * ```
 *                                                                                                                                                                                                                                                                                                                                                                                                                                 
 * SELECT current_user                       AS role,
 *        current_setting('server_version')  AS server_version,
 *        pg_postmaster_start_time()         AS started_at,
 *        (SELECT max(version) FROM schema_migrations) AS schema_version
 * ```
 */
export const checkDatabase = new PreparedQuery<ICheckDatabaseParams,ICheckDatabaseResult>(checkDatabaseIR);


