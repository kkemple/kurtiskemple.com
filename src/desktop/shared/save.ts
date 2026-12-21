/** Downloads of a drawing: its SVG source as a file, or the same drawing painted as a JPEG. */
function download(blob: Blob, name: string) {
  const anchor = document.createElement("a");
  anchor.download = name;
  anchor.href = URL.createObjectURL(blob);
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 4000);
}

/** name: the file name without its extension. */
export function saveSVG(source: string, name: string) {
  download(new Blob([source], { type: "image/svg+xml" }), name + ".svg");
}

/** The SVG drawn at its own width and height onto a canvas, saved as a JPEG. */
export function saveJPG(source: string, name: string, width: number, height: number) {
  const url = URL.createObjectURL(new Blob([source], { type: "image/svg+xml" }));
  const image = new Image();
  image.onload = () => {
    URL.revokeObjectURL(url);
    const canvas = Object.assign(document.createElement("canvas"), { width, height });
    canvas.getContext("2d")!.drawImage(image, 0, 0, width, height);
    canvas.toBlob((jpg) => jpg && download(jpg, name + ".jpg"), "image/jpeg", 0.92);
  };
  image.onerror = () => URL.revokeObjectURL(url);
  image.src = url;
}
