/** @jsxImportSource react */
import { render } from "@testing-library/react";
import { it,expect } from "vitest";
import { CORES } from "@/chime/campaign";
import { PARTS } from "@/chime/types";
import { art } from "@/chime/feedback/DeviceArt";

it("gives every core and fitting a distinct stamp with a local clip, including repeats",()=>{
  const ids=[...CORES,...PARTS,"supper"] as const;
  const view=render(<div>{ids.map((id,i)=><div key={i}>{art(id)}</div>)}</div>);
  const cells=Array.from(view.container.querySelectorAll("[data-chime-device]"),slot=>{
    const svg=slot.querySelector("svg")!;
    const href=svg.querySelector("image")!.getAttribute("href")!;
    const clip=svg.querySelector("clipPath")!.id;
    expect(svg.querySelector("image")!.getAttribute("clip-path")).toBe("url(#"+clip+")");
    return {image:href+" "+svg.getAttribute("viewBox"),clip};
  });
  expect(cells).toHaveLength(ids.length);
  expect(new Set(cells.map(c=>c.image)).size).toBe(16);
  expect(new Set(cells.map(c=>c.clip)).size).toBe(17);
  expect(cells.at(-1)?.image).toEqual(cells[CORES.length+PARTS.indexOf("supper")]?.image);
  view.unmount();
});
