/**
 * Validate GPX/TCX file
 */
export function isTrackFile(file: File): boolean {
  const filename = file.name.toLowerCase();
  return (
    filename.endsWith(".gpx") ||
    filename.endsWith(".tcx") ||
    file.type === "application/gpx+xml" ||
    file.type === "application/xml" ||
    file.type === "text/xml"
  );
}
