/** Types generated for queries found in "src/modules/venues/venues.sql" */
import { PreparedQuery } from '@pgtyped/runtime';

export type NumberOrString = number | string;

/** 'FindVenues' parameters type */
export interface IFindVenuesParams {
  city?: string | null | void;
  limit: number;
  offset: number;
}

/** 'FindVenues' return type */
export interface IFindVenuesResult {
  address: string;
  /** Загальна місткість; NULL — ще не заведена */
  capacity: number | null;
  city: string;
  created_at: Date;
  id: string;
  name: string;
  /** Ідентифікатор для URL, унікальний */
  slug: string;
  /** IANA-назва поясу майданчика, напр. Europe/Kyiv */
  timezone: string;
  updated_at: Date;
}

/** 'FindVenues' query type */
export interface IFindVenuesQuery {
  params: IFindVenuesParams;
  result: IFindVenuesResult;
}

const findVenuesIR: any = {"usedParamSet":{"city":true,"limit":true,"offset":true},"params":[{"name":"city","required":false,"transform":{"type":"scalar"},"locs":[{"a":765,"b":769},{"a":795,"b":799}]},{"name":"limit","required":true,"transform":{"type":"scalar"},"locs":[{"a":822,"b":828}]},{"name":"offset","required":true,"transform":{"type":"scalar"},"locs":[{"a":842,"b":849}]}],"statement":"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             \nSELECT id,\n       slug,\n       name,\n       city,\n       address,\n       timezone,\n       capacity,\n       created_at,\n       updated_at\n  FROM venues\n WHERE (:city::text IS NULL OR city = :city)\n ORDER BY id\n LIMIT :limit!::int\nOFFSET :offset!::int"};

/**
 * Query generated from SQL:
 * ```
 *                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              
 * SELECT id,
 *        slug,
 *        name,
 *        city,
 *        address,
 *        timezone,
 *        capacity,
 *        created_at,
 *        updated_at
 *   FROM venues
 *  WHERE (:city::text IS NULL OR city = :city)
 *  ORDER BY id
 *  LIMIT :limit!::int
 * OFFSET :offset!::int
 * ```
 */
export const findVenues = new PreparedQuery<IFindVenuesParams,IFindVenuesResult>(findVenuesIR);


/** 'CountVenues' parameters type */
export interface ICountVenuesParams {
  city?: string | null | void;
}

/** 'CountVenues' return type */
export interface ICountVenuesResult {
  total: string | null;
}

/** 'CountVenues' query type */
export interface ICountVenuesQuery {
  params: ICountVenuesParams;
  result: ICountVenuesResult;
}

const countVenuesIR: any = {"usedParamSet":{"city":true},"params":[{"name":"city","required":false,"transform":{"type":"scalar"},"locs":[{"a":346,"b":350},{"a":376,"b":380}]}],"statement":"                                                                                                                                                                                                                                                                                                          \nSELECT count(*) AS total\n  FROM venues\n WHERE (:city::text IS NULL OR city = :city)"};

/**
 * Query generated from SQL:
 * ```
 *                                                                                                                                                                                                                                                                                                           
 * SELECT count(*) AS total
 *   FROM venues
 *  WHERE (:city::text IS NULL OR city = :city)
 * ```
 */
export const countVenues = new PreparedQuery<ICountVenuesParams,ICountVenuesResult>(countVenuesIR);


/** 'FindVenueById' parameters type */
export interface IFindVenueByIdParams {
  id: NumberOrString;
}

/** 'FindVenueById' return type */
export interface IFindVenueByIdResult {
  address: string;
  /** Загальна місткість; NULL — ще не заведена */
  capacity: number | null;
  city: string;
  created_at: Date;
  id: string;
  name: string;
  /** Ідентифікатор для URL, унікальний */
  slug: string;
  /** IANA-назва поясу майданчика, напр. Europe/Kyiv */
  timezone: string;
  updated_at: Date;
}

/** 'FindVenueById' query type */
export interface IFindVenueByIdQuery {
  params: IFindVenueByIdParams;
  result: IFindVenueByIdResult;
}

const findVenueByIdIR: any = {"usedParamSet":{"id":true},"params":[{"name":"id","required":true,"transform":{"type":"scalar"},"locs":[{"a":163,"b":166}]}],"statement":"SELECT id,\n       slug,\n       name,\n       city,\n       address,\n       timezone,\n       capacity,\n       created_at,\n       updated_at\n  FROM venues\n WHERE id = :id!"};

/**
 * Query generated from SQL:
 * ```
 * SELECT id,
 *        slug,
 *        name,
 *        city,
 *        address,
 *        timezone,
 *        capacity,
 *        created_at,
 *        updated_at
 *   FROM venues
 *  WHERE id = :id!
 * ```
 */
export const findVenueById = new PreparedQuery<IFindVenueByIdParams,IFindVenueByIdResult>(findVenueByIdIR);


/** 'InsertVenue' parameters type */
export interface IInsertVenueParams {
  address: string;
  capacity?: number | null | void;
  city: string;
  name: string;
  slug: string;
  timezone: string;
}

/** 'InsertVenue' return type */
export interface IInsertVenueResult {
  address: string;
  /** Загальна місткість; NULL — ще не заведена */
  capacity: number | null;
  city: string;
  created_at: Date;
  id: string;
  name: string;
  /** Ідентифікатор для URL, унікальний */
  slug: string;
  /** IANA-назва поясу майданчика, напр. Europe/Kyiv */
  timezone: string;
  updated_at: Date;
}

/** 'InsertVenue' query type */
export interface IInsertVenueQuery {
  params: IInsertVenueParams;
  result: IInsertVenueResult;
}

const insertVenueIR: any = {"usedParamSet":{"slug":true,"name":true,"city":true,"address":true,"timezone":true,"capacity":true},"params":[{"name":"slug","required":true,"transform":{"type":"scalar"},"locs":[{"a":228,"b":233}]},{"name":"name","required":true,"transform":{"type":"scalar"},"locs":[{"a":236,"b":241}]},{"name":"city","required":true,"transform":{"type":"scalar"},"locs":[{"a":244,"b":249}]},{"name":"address","required":true,"transform":{"type":"scalar"},"locs":[{"a":252,"b":260}]},{"name":"timezone","required":true,"transform":{"type":"scalar"},"locs":[{"a":263,"b":272}]},{"name":"capacity","required":false,"transform":{"type":"scalar"},"locs":[{"a":275,"b":283}]}],"statement":"                                                                                                                                                        \nINSERT INTO venues (slug, name, city, address, timezone, capacity)\nVALUES (:slug!, :name!, :city!, :address!, :timezone!, :capacity)\nRETURNING id,\n          slug,\n          name,\n          city,\n          address,\n          timezone,\n          capacity,\n          created_at,\n          updated_at"};

/**
 * Query generated from SQL:
 * ```
 *                                                                                                                                                         
 * INSERT INTO venues (slug, name, city, address, timezone, capacity)
 * VALUES (:slug!, :name!, :city!, :address!, :timezone!, :capacity)
 * RETURNING id,
 *           slug,
 *           name,
 *           city,
 *           address,
 *           timezone,
 *           capacity,
 *           created_at,
 *           updated_at
 * ```
 */
export const insertVenue = new PreparedQuery<IInsertVenueParams,IInsertVenueResult>(insertVenueIR);


/** 'UpdateVenue' parameters type */
export interface IUpdateVenueParams {
  address?: string | null | void;
  capacity?: number | null | void;
  city?: string | null | void;
  id: NumberOrString;
  name?: string | null | void;
  timezone?: string | null | void;
}

/** 'UpdateVenue' return type */
export interface IUpdateVenueResult {
  address: string;
  /** Загальна місткість; NULL — ще не заведена */
  capacity: number | null;
  city: string;
  created_at: Date;
  id: string;
  name: string;
  /** Ідентифікатор для URL, унікальний */
  slug: string;
  /** IANA-назва поясу майданчика, напр. Europe/Kyiv */
  timezone: string;
  updated_at: Date;
}

/** 'UpdateVenue' query type */
export interface IUpdateVenueQuery {
  params: IUpdateVenueParams;
  result: IUpdateVenueResult;
}

const updateVenueIR: any = {"usedParamSet":{"name":true,"city":true,"address":true,"timezone":true,"capacity":true,"id":true},"params":[{"name":"name","required":false,"transform":{"type":"scalar"},"locs":[{"a":471,"b":475}]},{"name":"city","required":false,"transform":{"type":"scalar"},"locs":[{"a":520,"b":524}]},{"name":"address","required":false,"transform":{"type":"scalar"},"locs":[{"a":569,"b":576}]},{"name":"timezone","required":false,"transform":{"type":"scalar"},"locs":[{"a":624,"b":632}]},{"name":"capacity","required":false,"transform":{"type":"scalar"},"locs":[{"a":681,"b":689}]},{"name":"id","required":true,"transform":{"type":"scalar"},"locs":[{"a":746,"b":749}]}],"statement":"                                                                                                                                                                                                                                                                                                                                                                                                                                           \nUPDATE venues\n   SET name       = COALESCE(:name::text, name),\n       city       = COALESCE(:city::text, city),\n       address    = COALESCE(:address::text, address),\n       timezone   = COALESCE(:timezone::text, timezone),\n       capacity   = COALESCE(:capacity::int, capacity),\n       updated_at = now()\n WHERE id = :id!\nRETURNING id,\n          slug,\n          name,\n          city,\n          address,\n          timezone,\n          capacity,\n          created_at,\n          updated_at"};

/**
 * Query generated from SQL:
 * ```
 *                                                                                                                                                                                                                                                                                                                                                                                                                                            
 * UPDATE venues
 *    SET name       = COALESCE(:name::text, name),
 *        city       = COALESCE(:city::text, city),
 *        address    = COALESCE(:address::text, address),
 *        timezone   = COALESCE(:timezone::text, timezone),
 *        capacity   = COALESCE(:capacity::int, capacity),
 *        updated_at = now()
 *  WHERE id = :id!
 * RETURNING id,
 *           slug,
 *           name,
 *           city,
 *           address,
 *           timezone,
 *           capacity,
 *           created_at,
 *           updated_at
 * ```
 */
export const updateVenue = new PreparedQuery<IUpdateVenueParams,IUpdateVenueResult>(updateVenueIR);


/** 'DeleteVenue' parameters type */
export interface IDeleteVenueParams {
  id: NumberOrString;
}

/** 'DeleteVenue' return type */
export interface IDeleteVenueResult {
  id: string;
}

/** 'DeleteVenue' query type */
export interface IDeleteVenueQuery {
  params: IDeleteVenueParams;
  result: IDeleteVenueResult;
}

const deleteVenueIR: any = {"usedParamSet":{"id":true},"params":[{"name":"id","required":true,"transform":{"type":"scalar"},"locs":[{"a":189,"b":192}]}],"statement":"                                                                                                                                                             \nDELETE FROM venues\n WHERE id = :id!\nRETURNING id"};

/**
 * Query generated from SQL:
 * ```
 *                                                                                                                                                              
 * DELETE FROM venues
 *  WHERE id = :id!
 * RETURNING id
 * ```
 */
export const deleteVenue = new PreparedQuery<IDeleteVenueParams,IDeleteVenueResult>(deleteVenueIR);


