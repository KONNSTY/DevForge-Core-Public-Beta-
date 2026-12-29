import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { challenges, checkOutput } from "../frontend/src/lib/challenges.ts";

test("challenge IDs are unique and expected outputs are populated", () => {
  assert.equal(new Set(challenges.map(challenge => challenge.id)).size, challenges.length);
  for (const challenge of challenges) assert.ok(challenge.expected.length);
});
test("output check preserves order and rejects extra/missing output", () => {
  assert.equal(checkOutput([" 5 ", "7"], ["5", "7"]), true);
  assert.equal(checkOutput(["7", "5"], ["5", "7"]), false);
  assert.equal(checkOutput(["5", "7", "8"], ["5", "7"]), false);
  assert.equal(checkOutput(["5"], ["5", "7"]), false);
});
test("curriculum lesson IDs and course links are valid", () => {
  const lessons = JSON.parse(readFileSync(new URL("../frontend/src/data/curriculum.json", import.meta.url)));
  const ids = new Set(lessons.map(lesson => lesson.lesson_id));
  assert.equal(ids.size, lessons.length);
  for (const lesson of lessons) {
    assert.ok(lesson.title && lesson.track_id && lesson.interactive_challenge);
    for (const question of lesson.learning_guide?.questions ?? []) {
      assert.ok(Number.isInteger(question.answer) && question.answer >= 0 && question.answer < question.choices.length);
    }
  }
  const catalog = JSON.parse(readFileSync(new URL("../frontend/src/data/cs50-courses.json", import.meta.url)));
  for (const course of catalog.courses) for (const week of course.weeks) for (const id of week.lesson_ids ?? []) assert.ok(ids.has(id), id);
});
