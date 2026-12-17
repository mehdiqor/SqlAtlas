import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const script = (name) => readFileSync("content/" + name + ".js", "utf8");
const { all, sessions, projects, quizzes, english } = vm.runInNewContext(
  script("english") + "\n" + script("curriculum") + "\n;({all,sessions,projects,quizzes,english})",
);

test("preserves the complete bilingual curriculum", () => {
  assert.equal(all.length, 73);
  assert.equal(new Set(all.map(({ id }) => id)).size, all.length);
  assert.equal(projects.length, 5);
  assert.equal(quizzes.length, 5);
  for (const lesson of all) {
    assert.ok(lesson.title && lesson.sql, lesson.id);
    assert.ok(Object.keys(english).some((key) => key.startsWith(lesson.id + ".")), lesson.id);
  }
  assert.ok(sessions["4-6"].some(([who]) => who === "A"));
  assert.ok(sessions["4-6"].some(([who]) => who === "B"));
});