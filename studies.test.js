import test from "node:test";
import assert from "node:assert/strict";
import { analyze } from "./analyze.js";
import { studies, studyData } from "./studies.js";

const expected = {
  spike: [["Spike"], []],
  gap: [["Gap"], []],
  flatline: [["Flatline"], []],
  step: [[], []],
  dip: [[], ["Spike"]],
};
for (const study of studies) {
  test("Field guide · " + study.title, () => {
    const data = studyData(study.id);
    const outcomes = [undefined, study.change].map((config) =>
      analyze(data, config).events.map((event) => event.type),
    );
    assert.deepEqual(outcomes, expected[study.id]);
  });
}
