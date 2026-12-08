#!/usr/bin/env python3
"""Write an Elixir app's stage tests for every journey, in the form the
CodeMySpec loop reads.

    drill/stage_tests.py <AppModule> <app dir>

One file per journey, test/journeys/<slug>_test.exs. Each test is named
"<slug>: stage <N>", N counted from 1 in the order of `stages:`; the module
is tagged with the journey's slug and each test with its stage's id. Write
them before the first journey is handed in, so no agent has to name one.
"""
import pathlib
import re
import sys

HERE = pathlib.Path(__file__).resolve().parent.parent


def journey(path):
    slug, stages = None, []
    for line in path.read_text().splitlines():
        if m := re.match(r"slug:\s*(\S+)", line):
            slug = m.group(1)
        elif m := re.match(r"\s+- id:\s*(\S+)", line):
            stages.append(m.group(1))
    return slug, stages


def render(app, slug, stages):
    module = "".join(part.capitalize() for part in slug.split("-"))
    tests = "".join(
        f'''
  @tag stage: "{stage}"
  test "{slug}: stage {n}" do
    assert_stage("{slug}", "{stage}")
  end
'''
        for n, stage in enumerate(stages, 1)
    )
    return f'''defmodule {app}Web.Journeys.{module}Test do
  use ExUnit.Case

  import {app}Test.SpecWalk

  @moduletag :spec_walk
  @moduletag timeout: 900_000
  @moduletag journey: "{slug}"
{tests}end
'''


def main():
    app, target = sys.argv[1], pathlib.Path(sys.argv[2])
    out = target / "test" / "journeys"
    out.mkdir(parents=True, exist_ok=True)
    for path in sorted((HERE / "journeys").glob("*.yml")):
        slug, stages = journey(path)
        file = out / f"{slug.replace('-', '_')}_test.exs"
        file.write_text(render(app, slug, stages))
        print(f"{file}: {len(stages)} stages")


if __name__ == "__main__":
    main()
