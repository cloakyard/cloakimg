export function imageSelectionError(files: File[], multiple: boolean): string | null {
  if (!multiple && files.length > 1) {
    return "Choose one image at a time. Your current selection is unchanged.";
  }
  if (
    files.some(
      (file) =>
        !file.type.startsWith("image/") &&
        !/\.(jpe?g|png|webp|avif|gif|heic|heif|bmp|svg)$/i.test(file.name),
    )
  ) {
    return "Choose an image file, such as JPG, PNG, WebP, AVIF, GIF, HEIC or HEIF.";
  }
  if (files.some((file) => file.size === 0)) {
    return "That image is empty. Choose a file that contains image data.";
  }
  return null;
}
