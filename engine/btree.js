// Deterministic SQL Composite B-Tree Index Simulator (10,000 rows, 25 rows/page -> 400 leaf pages)
export const TABLE_STATS = {
  totalRows: 10000,
  rowsPerPage: 25,
  totalHeapPages: 400,
  indexName: 'idx_users_country_age',
  indexColumns: ['country', 'age'],
};

export const SQL_QUERIES = {
  leftPrefixAnd: {
    id: 'leftPrefixAnd',
    label: "WHERE country = 'US' AND age > 30",
    sql: "SELECT id, name FROM users WHERE country = 'US' AND age > 30;",
    strategy: 'B-Tree Index Range Seek',
    usesIndex: true,
    pagesRead: 4,
    rowsExamined: 86,
    rowsReturned: 86,
    estLatencyMs: 0.4,
    path: ['Root Node [CA | JP | US]', "Branch [US, age 18..65]", "Leaf Range [US, 31..65] (2 pages)"],
    why: 'The composite index (country, age) is sorted first by country, then by age inside each country. Filtering by the leftmost prefix (country = "US") lets the engine jump directly to the contiguous "US" leaf slice in O(log N) and scan only ages > 30.',
  },
  rightColumnOnly: {
    id: 'rightColumnOnly',
    label: 'WHERE age > 30 (skips country!)',
    sql: 'SELECT id, name FROM users WHERE age > 30;',
    strategy: 'Full Table Scan (Index Bypassed!)',
    usesIndex: false,
    pagesRead: 400,
    rowsExamined: 10000,
    rowsReturned: 4210,
    estLatencyMs: 38.6,
    path: ['Index (country, age) NOT contiguous for age alone', 'Fallback: Sequential Scan Pages 1..400'],
    why: 'Inside (country, age), ages are only sorted WITHIN each country — e.g. (CA, 55) appears before (JP, 19) and (US, 21). Without fixing the leftmost column (country), age > 30 is scattered across every leaf page, forcing a 400-page full table scan (100x more I/O!).',
  },
  orDisjunction: {
    id: 'orDisjunction',
    label: "WHERE country = 'US' OR age > 30",
    sql: "SELECT id, name FROM users WHERE country = 'US' OR age > 30;",
    strategy: 'Full Table Scan (OR breaks single seek)',
    usesIndex: false,
    pagesRead: 400,
    rowsExamined: 10000,
    rowsReturned: 5480,
    estLatencyMs: 42.1,
    path: ["Left branch matches country='US'", 'Right branch (age > 30) lacks leading index', 'Planner falls back to Full Scan (400 pages)'],
    why: 'Even though country = "US" can use the index, the OR clause requires also finding every non-US row where age > 30. Because the right side cannot use (country, age), the query planner reads all 400 heap pages.',
  },
  leftOnly: {
    id: 'leftOnly',
    label: "WHERE country = 'JP'",
    sql: "SELECT id, name FROM users WHERE country = 'JP';",
    strategy: 'B-Tree Index Seek (Leftmost Prefix)',
    usesIndex: true,
    pagesRead: 6,
    rowsExamined: 140,
    rowsReturned: 140,
    estLatencyMs: 0.7,
    path: ['Root Node [CA | JP | US]', "Branch [JP, age 18..65]", "Leaf Range [JP, *] (4 pages)"],
    why: 'Querying only the leftmost column (country) still hits the B-Tree directly because all "JP" entries sit contiguously together.',
  },
};

export function evaluateSqlQuery(queryId) {
  const q = SQL_QUERIES[queryId] || SQL_QUERIES.leftPrefixAnd;
  const ioReductionPct = Number((((TABLE_STATS.totalHeapPages - q.pagesRead) / TABLE_STATS.totalHeapPages) * 100).toFixed(1));
  return { ...q, totalHeapPages: TABLE_STATS.totalHeapPages, ioReductionPct };
}
