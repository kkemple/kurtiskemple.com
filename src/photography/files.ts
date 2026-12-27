/** The photographs as the build knows them: the data, plus each file's ID, address and size. */
import { join } from "node:path";
import { photographs, type Photograph } from "../data/photography";

export interface PhotoFile extends Photograph {
  id: number;
  src: string;
  width: number;
  height: number;
}

let read: Promise<PhotoFile[]> | undefined;

/** Every photograph by position (ID − 1), measured once per build. */
export function photoFiles(): Promise<PhotoFile[]> {
  read ??= import("sharp").then(({ default: sharp }) =>
    Promise.all(
      photographs.map(async (photo, i) => {
        const src = `/images/photography/${photo.file}`;
        const { width, height } = await sharp(join(process.cwd(), "public", src)).metadata();
        if (!width || !height) throw new Error(`Couldn't measure ${src}`);
        return { ...photo, id: i + 1, src, width, height };
      }),
    ),
  );
  return read;
}
