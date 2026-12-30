import { FilterQuery, HydratedDocument, Model } from 'mongoose'
import { ListQueryDto, Paginated } from './pagination'

export interface PageOptions<T> {
  filter?: FilterQuery<T>
  /**
   * The text fields `search` looks in, as database paths. List only fields that the caller may read:
   * a search tells whether a hidden value contains the text.
   */
  searchFields: readonly string[]
  /** `_id` is added as the last key, so that equal values never move between pages. */
  sort: Record<string, 1 | -1>
  /** Fields to load or leave out, such as `-content`. */
  select?: string
  /** How text is compared when sorting, such as Vietnamese names. */
  collation?: { locale: string; strength?: number }
}

/** Combining marks, as decomposed text stores its accents. Literal: the database does not read `\u`. */
const MARKS = '[̀-ͯ]*'

/** Every Vietnamese letter that a letter without accents stands for. */
const VARIANTS: Record<string, string> = {
  a: 'aàáảãạăằắẳẵặâầấẩẫậ',
  d: 'dđ',
  e: 'eèéẻẽẹêềếểễệ',
  i: 'iìíỉĩị',
  o: 'oòóỏõọôồốổỗộơờớởỡợ',
  u: 'uùúủũụưừứửữự',
  y: 'yỳýỷỹỵ'
}

/**
 * A pattern that finds `search` in any letter case, with or without Vietnamese accents: `lua` and
 * `lúa` both find `Lúa` and `lua`. Typed text is matched as it is, never as a pattern.
 */
export function searchPattern(search: string): RegExp {
  const bare = search.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
  const source = [...bare.toLowerCase()]
    .map((char) => {
      const variants = VARIANTS[char]
      if (variants) return `[${variants}${variants.toUpperCase()}]${MARKS}`
      const escaped = char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      return /\p{L}/u.test(char) ? `${escaped}${MARKS}` : escaped
    })
    .join('')
  return new RegExp(source, 'i')
}

/** Narrows `filter` to the records where one of `fields` contains `search`. */
/** Exact accented whole-word match, case-insensitive. */
function exactSearchPattern(search: string): RegExp {
  const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(^|[^\\p{L}])${escaped}(?=$|[^\\p{L}])`, 'iu')
}

export function withSearch<T>(
  filter: FilterQuery<T>,
  search: string | undefined,
  fields: readonly string[]
): FilterQuery<T> {
  if (!search) return filter
  const pattern = exactSearchPattern(search)
  // Under `$and`, so that an `$or` of the filter itself is kept.
  return { $and: [filter, { $or: fields.map((field) => ({ [field]: pattern })) }] } as FilterQuery<T>
}

/** One page of a collection. The only place that turns a list query into a database query. */
export async function paginate<T>(
  model: Model<T>,
  { page, limit, search }: ListQueryDto,
  { filter = {}, searchFields, sort, select, collation }: PageOptions<T>
): Promise<Paginated<HydratedDocument<T>>> {
  const where = withSearch(filter, search, searchFields)
  // The order of the keys is the order of the sort: `_id` must stay last.
  const direction = Object.values(sort).at(-1) ?? -1
  const find = model
    .find(where)
    .sort({ ...sort, _id: sort._id ?? direction })
    .skip((page - 1) * limit)
    .limit(limit)
  if (select) find.select(select)
  if (collation) find.collation(collation)

  const [items, total] = await Promise.all([find.exec(), model.countDocuments(where).exec()])
  return new Paginated(items as HydratedDocument<T>[], total, page, limit)
}
