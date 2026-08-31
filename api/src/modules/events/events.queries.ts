/** Types generated for queries found in "src/modules/events/events.sql" */
import { PreparedQuery } from '@pgtyped/runtime';

export type DateOrString = Date | string;

export type NumberOrString = number | string;

/** 'FindEvents' parameters type */
export interface IFindEventsParams {
  limit: number;
  offset: number;
  status?: string | null | void;
  venueId?: NumberOrString | null | void;
}

/** 'FindEvents' return type */
export interface IFindEventsResult {
  created_at: Date;
  description: string | null;
  ends_at: Date | null;
  id: string;
  /** Момент першої публікації; зберігається навіть після скасування */
  published_at: Date | null;
  slug: string;
  starts_at: Date;
  /** draft | published | cancelled; на Stage 01 стане FK на lookup-таблицю */
  status: string;
  title: string;
  updated_at: Date;
  venue_city: string;
  venue_id: string;
  venue_name: string;
}

/** 'FindEvents' query type */
export interface IFindEventsQuery {
  params: IFindEventsParams;
  result: IFindEventsResult;
}

const findEventsIR: any = {"usedParamSet":{"venueId":true,"status":true,"limit":true,"offset":true},"params":[{"name":"venueId","required":false,"transform":{"type":"scalar"},"locs":[{"a":713,"b":720},{"a":754,"b":761}]},{"name":"status","required":false,"transform":{"type":"scalar"},"locs":[{"a":772,"b":778},{"a":808,"b":814}]},{"name":"limit","required":true,"transform":{"type":"scalar"},"locs":[{"a":852,"b":858}]},{"name":"offset","required":true,"transform":{"type":"scalar"},"locs":[{"a":872,"b":879}]}],"statement":"                                                                                                                                                                                                                                                                                                                                                                                                     \nSELECT e.id,\n       e.slug,\n       e.title,\n       e.description,\n       e.status,\n       e.starts_at,\n       e.ends_at,\n       e.published_at,\n       e.created_at,\n       e.updated_at,\n       e.venue_id,\n       v.name AS venue_name,\n       v.city AS venue_city\n  FROM events e\n  JOIN venues v ON v.id = e.venue_id\n WHERE (:venueId::bigint IS NULL OR e.venue_id = :venueId)\n   AND (:status::text IS NULL OR e.status = :status)\n ORDER BY e.starts_at, e.id\n LIMIT :limit!::int\nOFFSET :offset!::int"};

/**
 * Query generated from SQL:
 * ```
 *                                                                                                                                                                                                                                                                                                                                                                                                      
 * SELECT e.id,
 *        e.slug,
 *        e.title,
 *        e.description,
 *        e.status,
 *        e.starts_at,
 *        e.ends_at,
 *        e.published_at,
 *        e.created_at,
 *        e.updated_at,
 *        e.venue_id,
 *        v.name AS venue_name,
 *        v.city AS venue_city
 *   FROM events e
 *   JOIN venues v ON v.id = e.venue_id
 *  WHERE (:venueId::bigint IS NULL OR e.venue_id = :venueId)
 *    AND (:status::text IS NULL OR e.status = :status)
 *  ORDER BY e.starts_at, e.id
 *  LIMIT :limit!::int
 * OFFSET :offset!::int
 * ```
 */
export const findEvents = new PreparedQuery<IFindEventsParams,IFindEventsResult>(findEventsIR);


/** 'CountEvents' parameters type */
export interface ICountEventsParams {
  status?: string | null | void;
  venueId?: NumberOrString | null | void;
}

/** 'CountEvents' return type */
export interface ICountEventsResult {
  total: string | null;
}

/** 'CountEvents' query type */
export interface ICountEventsQuery {
  params: ICountEventsParams;
  result: ICountEventsResult;
}

const countEventsIR: any = {"usedParamSet":{"venueId":true,"status":true},"params":[{"name":"venueId","required":false,"transform":{"type":"scalar"},"locs":[{"a":49,"b":56},{"a":90,"b":97}]},{"name":"status","required":false,"transform":{"type":"scalar"},"locs":[{"a":108,"b":114},{"a":144,"b":150}]}],"statement":"SELECT count(*) AS total\n  FROM events e\n WHERE (:venueId::bigint IS NULL OR e.venue_id = :venueId)\n   AND (:status::text IS NULL OR e.status = :status)"};

/**
 * Query generated from SQL:
 * ```
 * SELECT count(*) AS total
 *   FROM events e
 *  WHERE (:venueId::bigint IS NULL OR e.venue_id = :venueId)
 *    AND (:status::text IS NULL OR e.status = :status)
 * ```
 */
export const countEvents = new PreparedQuery<ICountEventsParams,ICountEventsResult>(countEventsIR);


/** 'FindEventById' parameters type */
export interface IFindEventByIdParams {
  id: NumberOrString;
}

/** 'FindEventById' return type */
export interface IFindEventByIdResult {
  created_at: Date;
  description: string | null;
  ends_at: Date | null;
  id: string;
  /** Момент першої публікації; зберігається навіть після скасування */
  published_at: Date | null;
  slug: string;
  starts_at: Date;
  /** draft | published | cancelled; на Stage 01 стане FK на lookup-таблицю */
  status: string;
  title: string;
  updated_at: Date;
  venue_city: string;
  venue_id: string;
  venue_name: string;
}

/** 'FindEventById' query type */
export interface IFindEventByIdQuery {
  params: IFindEventByIdParams;
  result: IFindEventByIdResult;
}

const findEventByIdIR: any = {"usedParamSet":{"id":true},"params":[{"name":"id","required":true,"transform":{"type":"scalar"},"locs":[{"a":329,"b":332}]}],"statement":"SELECT e.id,\n       e.slug,\n       e.title,\n       e.description,\n       e.status,\n       e.starts_at,\n       e.ends_at,\n       e.published_at,\n       e.created_at,\n       e.updated_at,\n       e.venue_id,\n       v.name AS venue_name,\n       v.city AS venue_city\n  FROM events e\n  JOIN venues v ON v.id = e.venue_id\n WHERE e.id = :id!"};

/**
 * Query generated from SQL:
 * ```
 * SELECT e.id,
 *        e.slug,
 *        e.title,
 *        e.description,
 *        e.status,
 *        e.starts_at,
 *        e.ends_at,
 *        e.published_at,
 *        e.created_at,
 *        e.updated_at,
 *        e.venue_id,
 *        v.name AS venue_name,
 *        v.city AS venue_city
 *   FROM events e
 *   JOIN venues v ON v.id = e.venue_id
 *  WHERE e.id = :id!
 * ```
 */
export const findEventById = new PreparedQuery<IFindEventByIdParams,IFindEventByIdResult>(findEventByIdIR);


/** 'InsertEvent' parameters type */
export interface IInsertEventParams {
  description?: string | null | void;
  endsAt?: DateOrString | null | void;
  slug: string;
  startsAt: DateOrString;
  title: string;
  venueId: NumberOrString;
}

/** 'InsertEvent' return type */
export interface IInsertEventResult {
  created_at: Date;
  description: string | null;
  ends_at: Date | null;
  id: string;
  /** Момент першої публікації; зберігається навіть після скасування */
  published_at: Date | null;
  slug: string;
  starts_at: Date;
  /** draft | published | cancelled; на Stage 01 стане FK на lookup-таблицю */
  status: string;
  title: string;
  updated_at: Date;
  venue_id: string;
}

/** 'InsertEvent' query type */
export interface IInsertEventQuery {
  params: IInsertEventParams;
  result: IInsertEventResult;
}

const insertEventIR: any = {"usedParamSet":{"venueId":true,"slug":true,"title":true,"description":true,"startsAt":true,"endsAt":true},"params":[{"name":"venueId","required":true,"transform":{"type":"scalar"},"locs":[{"a":303,"b":311}]},{"name":"slug","required":true,"transform":{"type":"scalar"},"locs":[{"a":314,"b":319}]},{"name":"title","required":true,"transform":{"type":"scalar"},"locs":[{"a":322,"b":328}]},{"name":"description","required":false,"transform":{"type":"scalar"},"locs":[{"a":331,"b":342}]},{"name":"startsAt","required":true,"transform":{"type":"scalar"},"locs":[{"a":345,"b":354}]},{"name":"endsAt","required":false,"transform":{"type":"scalar"},"locs":[{"a":357,"b":363}]}],"statement":"                                                                                                                                                                                                                          \nINSERT INTO events (venue_id, slug, title, description, starts_at, ends_at)\nVALUES (:venueId!, :slug!, :title!, :description, :startsAt!, :endsAt)\nRETURNING id,\n          slug,\n          title,\n          description,\n          status,\n          starts_at,\n          ends_at,\n          published_at,\n          created_at,\n          updated_at,\n          venue_id"};

/**
 * Query generated from SQL:
 * ```
 *                                                                                                                                                                                                                           
 * INSERT INTO events (venue_id, slug, title, description, starts_at, ends_at)
 * VALUES (:venueId!, :slug!, :title!, :description, :startsAt!, :endsAt)
 * RETURNING id,
 *           slug,
 *           title,
 *           description,
 *           status,
 *           starts_at,
 *           ends_at,
 *           published_at,
 *           created_at,
 *           updated_at,
 *           venue_id
 * ```
 */
export const insertEvent = new PreparedQuery<IInsertEventParams,IInsertEventResult>(insertEventIR);


/** 'UpdateEvent' parameters type */
export interface IUpdateEventParams {
  description?: string | null | void;
  endsAt?: DateOrString | null | void;
  id: NumberOrString;
  startsAt?: DateOrString | null | void;
  title?: string | null | void;
}

/** 'UpdateEvent' return type */
export interface IUpdateEventResult {
  created_at: Date;
  description: string | null;
  ends_at: Date | null;
  id: string;
  /** Момент першої публікації; зберігається навіть після скасування */
  published_at: Date | null;
  slug: string;
  starts_at: Date;
  /** draft | published | cancelled; на Stage 01 стане FK на lookup-таблицю */
  status: string;
  title: string;
  updated_at: Date;
  venue_id: string;
}

/** 'UpdateEvent' query type */
export interface IUpdateEventQuery {
  params: IUpdateEventParams;
  result: IUpdateEventResult;
}

const updateEventIR: any = {"usedParamSet":{"title":true,"description":true,"startsAt":true,"endsAt":true,"id":true},"params":[{"name":"title","required":false,"transform":{"type":"scalar"},"locs":[{"a":44,"b":49}]},{"name":"description","required":false,"transform":{"type":"scalar"},"locs":[{"a":96,"b":107}]},{"name":"startsAt","required":false,"transform":{"type":"scalar"},"locs":[{"a":160,"b":168}]},{"name":"endsAt","required":false,"transform":{"type":"scalar"},"locs":[{"a":226,"b":232}]},{"name":"id","required":true,"transform":{"type":"scalar"},"locs":[{"a":297,"b":300}]}],"statement":"UPDATE events\n   SET title       = COALESCE(:title::text, title),\n       description = COALESCE(:description::text, description),\n       starts_at   = COALESCE(:startsAt::timestamptz, starts_at),\n       ends_at     = COALESCE(:endsAt::timestamptz, ends_at),\n       updated_at  = now()\n WHERE id = :id!\nRETURNING id,\n          slug,\n          title,\n          description,\n          status,\n          starts_at,\n          ends_at,\n          published_at,\n          created_at,\n          updated_at,\n          venue_id"};

/**
 * Query generated from SQL:
 * ```
 * UPDATE events
 *    SET title       = COALESCE(:title::text, title),
 *        description = COALESCE(:description::text, description),
 *        starts_at   = COALESCE(:startsAt::timestamptz, starts_at),
 *        ends_at     = COALESCE(:endsAt::timestamptz, ends_at),
 *        updated_at  = now()
 *  WHERE id = :id!
 * RETURNING id,
 *           slug,
 *           title,
 *           description,
 *           status,
 *           starts_at,
 *           ends_at,
 *           published_at,
 *           created_at,
 *           updated_at,
 *           venue_id
 * ```
 */
export const updateEvent = new PreparedQuery<IUpdateEventParams,IUpdateEventResult>(updateEventIR);


/** 'PublishEvent' parameters type */
export interface IPublishEventParams {
  id: NumberOrString;
}

/** 'PublishEvent' return type */
export interface IPublishEventResult {
  created_at: Date;
  description: string | null;
  ends_at: Date | null;
  id: string;
  /** Момент першої публікації; зберігається навіть після скасування */
  published_at: Date | null;
  slug: string;
  starts_at: Date;
  /** draft | published | cancelled; на Stage 01 стане FK на lookup-таблицю */
  status: string;
  title: string;
  updated_at: Date;
  venue_id: string;
}

/** 'PublishEvent' query type */
export interface IPublishEventQuery {
  params: IPublishEventParams;
  result: IPublishEventResult;
}

const publishEventIR: any = {"usedParamSet":{"id":true},"params":[{"name":"id","required":true,"transform":{"type":"scalar"},"locs":[{"a":376,"b":379}]}],"statement":"                                                                                                                                                                                                                                         \nUPDATE events\n   SET status       = 'published',\n       published_at = COALESCE(published_at, now()),\n       updated_at   = now()\n WHERE id = :id!\n   AND status <> 'published'\nRETURNING id,\n          slug,\n          title,\n          description,\n          status,\n          starts_at,\n          ends_at,\n          published_at,\n          created_at,\n          updated_at,\n          venue_id"};

/**
 * Query generated from SQL:
 * ```
 *                                                                                                                                                                                                                                          
 * UPDATE events
 *    SET status       = 'published',
 *        published_at = COALESCE(published_at, now()),
 *        updated_at   = now()
 *  WHERE id = :id!
 *    AND status <> 'published'
 * RETURNING id,
 *           slug,
 *           title,
 *           description,
 *           status,
 *           starts_at,
 *           ends_at,
 *           published_at,
 *           created_at,
 *           updated_at,
 *           venue_id
 * ```
 */
export const publishEvent = new PreparedQuery<IPublishEventParams,IPublishEventResult>(publishEventIR);


/** 'CancelEvent' parameters type */
export interface ICancelEventParams {
  id: NumberOrString;
}

/** 'CancelEvent' return type */
export interface ICancelEventResult {
  created_at: Date;
  description: string | null;
  ends_at: Date | null;
  id: string;
  /** Момент першої публікації; зберігається навіть після скасування */
  published_at: Date | null;
  slug: string;
  starts_at: Date;
  /** draft | published | cancelled; на Stage 01 стане FK на lookup-таблицю */
  status: string;
  title: string;
  updated_at: Date;
  venue_id: string;
}

/** 'CancelEvent' query type */
export interface ICancelEventQuery {
  params: ICancelEventParams;
  result: ICancelEventResult;
}

const cancelEventIR: any = {"usedParamSet":{"id":true},"params":[{"name":"id","required":true,"transform":{"type":"scalar"},"locs":[{"a":300,"b":303}]}],"statement":"                                                                                                                                                                                                                      \nUPDATE events\n   SET status     = 'cancelled',\n       updated_at = now()\n WHERE id = :id!\n   AND status <> 'cancelled'\nRETURNING id,\n          slug,\n          title,\n          description,\n          status,\n          starts_at,\n          ends_at,\n          published_at,\n          created_at,\n          updated_at,\n          venue_id"};

/**
 * Query generated from SQL:
 * ```
 *                                                                                                                                                                                                                       
 * UPDATE events
 *    SET status     = 'cancelled',
 *        updated_at = now()
 *  WHERE id = :id!
 *    AND status <> 'cancelled'
 * RETURNING id,
 *           slug,
 *           title,
 *           description,
 *           status,
 *           starts_at,
 *           ends_at,
 *           published_at,
 *           created_at,
 *           updated_at,
 *           venue_id
 * ```
 */
export const cancelEvent = new PreparedQuery<ICancelEventParams,ICancelEventResult>(cancelEventIR);


/** 'DeleteEvent' parameters type */
export interface IDeleteEventParams {
  id: NumberOrString;
}

/** 'DeleteEvent' return type */
export interface IDeleteEventResult {
  id: string;
}

/** 'DeleteEvent' query type */
export interface IDeleteEventQuery {
  params: IDeleteEventParams;
  result: IDeleteEventResult;
}

const deleteEventIR: any = {"usedParamSet":{"id":true},"params":[{"name":"id","required":true,"transform":{"type":"scalar"},"locs":[{"a":31,"b":34}]}],"statement":"DELETE FROM events\n WHERE id = :id!\nRETURNING id"};

/**
 * Query generated from SQL:
 * ```
 * DELETE FROM events
 *  WHERE id = :id!
 * RETURNING id
 * ```
 */
export const deleteEvent = new PreparedQuery<IDeleteEventParams,IDeleteEventResult>(deleteEventIR);


