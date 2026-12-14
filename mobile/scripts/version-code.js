/**
 * Android versionCode / iOS build number from the version: 1.4.2 → 10402.
 * The stores require it to go up with every upload, which this does as long as the version does.
 */
module.exports = function versionCode(version) {
  const match = /^(\d+)\.(\d{1,2})\.(\d{1,2})$/.exec(version);
  if (!match) throw new Error(`Version must look like 1.4.2 (minor and patch up to 99), got "${version}"`);
  const [major, minor, patch] = match.slice(1).map(Number);
  return major * 10000 + minor * 100 + patch;
};
