const offlineExercises = {
  "1-1": {
    sql: `WITH Expensive AS (SELECT CustomerId FROM Orders WHERE Amount >= 500)
SELECT CustomerId, COUNT(*) AS Total
FROM Expensive GROUP BY CustomerId ORDER BY CustomerId;`,
    capabilities: [],
  },
  "1-2": {
    sql: `WITH RECURSIVE Tree AS (
  SELECT Id, ParentId, 0 AS Depth FROM Assets WHERE Id = 1
  UNION ALL
  SELECT a.Id, a.ParentId, t.Depth + 1
  FROM Assets a JOIN Tree t ON a.ParentId = t.Id
)
SELECT * FROM Tree ORDER BY Depth, Id;`,
    capabilities: ["recursive-cte"],
  },
  "1-3": {
    sql: `SELECT Id, CustomerId, Amount,
  ROW_NUMBER() OVER (PARTITION BY CustomerId ORDER BY Amount DESC, Id) AS RankNo,
  SUM(Amount) OVER (PARTITION BY CustomerId ORDER BY Id) AS RunningTotal
FROM Orders ORDER BY CustomerId, Id;`,
    capabilities: ["window-functions"],
  },
};

const lessonMetadata = Object.fromEntries(chapters.flatMap(({ name, lessons }) => lessons.map((lesson) => {
  const offline = offlineExercises[lesson.id];
  return [lesson.id, {
    chapter: name,
    supportedEngines: offline ? ["sqlite", "sqlserver"] : ["sqlserver"],
    requiredCapabilities: sessions[lesson.id] ? ["transactions", "concurrent-sessions"] : [],
    prerequisites: lesson.id === "1-2" ? ["1-1"] : [],
    offline,
  }];
})));