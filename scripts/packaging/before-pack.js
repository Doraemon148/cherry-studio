const { createHash } = require('node:crypto')
const { Arch } = require('electron-builder')
const { rebuild } = require('@electron/rebuild')
const fs = require('fs')
const path = require('path')
const { parse } = require('yaml')

const { ensureLinuxNativeArtifact } = require('../linux-native/download')
const { buildExternalApp } = require('../../native/external-app/build.cjs')

// Retained native packages for Cherry Studio Lite (image processing, hashing, SQLite DB, macOS permissions).
const packages = [
  '@img/sharp-darwin-arm64',
  '@img/sharp-darwin-x64',
  '@img/sharp-libvips-darwin-arm64',
  '@img/sharp-libvips-darwin-x64',
  '@img/sharp-libvips-linux-arm64',
  '@img/sharp-libvips-linuxmusl-arm64',
  '@img/sharp-libvips-linux-x64',
  '@img/sharp-libvips-linuxmusl-x64',
  '@img/sharp-linux-arm64',
  '@img/sharp-linux-x64',
  '@img/sharp-linuxmusl-arm64',
  '@img/sharp-linuxmusl-x64',
  '@img/sharp-win32-arm64',
  '@img/sharp-win32-x64',
  '@node-rs/xxhash-darwin-arm64',
  '@node-rs/xxhash-darwin-x64',
  '@node-rs/xxhash-linux-arm64-gnu',
  '@node-rs/xxhash-linux-arm64-musl',
  '@node-rs/xxhash-linux-x64-gnu',
  '@node-rs/xxhash-linux-x64-musl',
  '@node-rs/xxhash-win32-arm64-msvc',
  '@node-rs/xxhash-win32-x64-msvc',
  '@aiany/sqlite-vec-darwin-arm64',
  '@aiany/sqlite-vec-darwin-x64',
  '@aiany/sqlite-vec-linux-arm64',
  '@aiany/sqlite-vec-linux-x64',
  '@aiany/sqlite-vec-windows-arm64',
  '@aiany/sqlite-vec-windows-x64',
  'node-mac-permissions'
]

const EXCLUDED_NATIVE_PACKAGES = [
  '@firecrawl/anydoc-darwin-arm64',
  '@firecrawl/anydoc-darwin-x64',
  '@firecrawl/anydoc-linux-arm64-gnu',
  '@firecrawl/anydoc-linux-arm64-musl',
  '@firecrawl/anydoc-linux-x64-gnu',
  '@firecrawl/anydoc-linux-x64-musl',
  '@firecrawl/anydoc-win32-x64-msvc',
  '@napi-rs/system-ocr-darwin-arm64',
  '@napi-rs/system-ocr-darwin-x64',
  '@napi-rs/system-ocr-win32-arm64-msvc',
  '@napi-rs/system-ocr-win32-x64-msvc',
  '@napi-rs/canvas-linux-x64-gnu',
  '@napi-rs/canvas-linux-x64-musl',
  '@napi-rs/canvas-linux-arm64-gnu',
  '@napi-rs/canvas-linux-arm64-musl',
  '@napi-rs/canvas-darwin-x64',
  '@napi-rs/canvas-darwin-arm64',
  '@napi-rs/canvas-win32-x64-msvc',
  '@napi-rs/canvas-win32-arm64-msvc',
  '@node-datachannel/android-arm64',
  '@node-datachannel/darwin-arm64',
  '@node-datachannel/darwin-x64',
  '@node-datachannel/linux-arm64-gnu',
  '@node-datachannel/linux-arm64-musl',
  '@node-datachannel/linux-x64-gnu',
  '@node-datachannel/linux-x64-musl',
  '@node-datachannel/win32-arm64-msvc',
  '@node-datachannel/win32-x64-msvc',
  'node-screenshots-darwin-arm64',
  'node-screenshots-darwin-x64',
  'node-screenshots-linux-arm64-gnu',
  'node-screenshots-linux-x64-gnu',
  'node-screenshots-linux-x64-musl',
  'node-screenshots-win32-arm64-msvc',
  'node-screenshots-win32-ia32-msvc',
  'node-screenshots-win32-x64-msvc',
  '@cursor/sdk-darwin-arm64',
  '@cursor/sdk-darwin-x64',
  '@cursor/sdk-linux-arm64',
  '@cursor/sdk-linux-x64',
  '@cursor/sdk-win32-x64'
]

const platformOnlyPackages = {
  darwin: ['node-mac-permissions']
}

const platformToArch = {
  mac: 'darwin',
  windows: 'win32',
  linux: 'linux',
  linuxmusl: 'linuxmusl'
}

async function prepareNativeModulesForElectron(
  context,
  rebuildFn = rebuild,
  ensureLinuxArtifact = ensureLinuxNativeArtifact
) {
  const arch = context.arch === Arch.arm64 ? 'arm64' : 'x64'
  const platformName = context.packager.platform.name
  const platform = platformToArch[platformName]
  const electronVersion = context.packager.config.electronVersion
  const projectRoot = context.packager.projectDir

  if (!platform || !electronVersion) {
    throw new Error(`Cannot resolve Electron rebuild target for ${platformName}-${arch}`)
  }

  if (platform === 'linux') {
    if (context.arch !== Arch.arm64 && context.arch !== Arch.x64) {
      throw new Error(`Unsupported Linux packaging architecture: ${context.arch}`)
    }
    const artifact = ensureLinuxArtifact({ projectRoot, arch })
    process.stdout.write(
      `${artifact.cached ? 'Verified cached' : 'Downloaded'} GLIBC-compatible better-sqlite3 for ` +
        `linux-${arch} (${artifact.inspection.sha256})\n`
    )
    return
  }

  const moduleRoot = path.dirname(require.resolve('better-sqlite3/package.json', { paths: [projectRoot] }))
  const targetPrebuild = path.join(moduleRoot, `prebuilds/${platform}-${arch}.node`)
  const nativeCacheDir = process.env.CHERRY_ELECTRON_NATIVE_CACHE?.trim()
  let cachedBinary = null
  if (nativeCacheDir) {
    const hash = createHash('sha256').update(`${platform}\0${arch}\0${electronVersion}`)
    for (const relPath of ['package.json', 'binding.gyp']) {
      const candidate = path.join(moduleRoot, relPath)
      if (fs.existsSync(candidate)) {
        hash.update('\0').update(fs.readFileSync(candidate))
      }
    }
    const cacheKey = hash.digest('hex').slice(0, 12)
    cachedBinary = path.join(nativeCacheDir, `better-sqlite3-${platform}-${arch}-e${electronVersion}-${cacheKey}.node`)
    if (fs.existsSync(cachedBinary) && fs.statSync(cachedBinary).size > 0) {
      fs.mkdirSync(path.dirname(targetPrebuild), { recursive: true })
      fs.copyFileSync(cachedBinary, targetPrebuild)
      process.stdout.write(`Restored cached Electron better-sqlite3 for ${platform}-${arch} (${cacheKey})\n`)
      return
    }
  }

  const sourceBinding = path.join(moduleRoot, 'build/Release/better_sqlite3.node')
  fs.rmSync(sourceBinding, { force: true })
  const forceBuild = process.env.npm_package_config_node_gyp_force_build
  process.env.npm_package_config_node_gyp_force_build = '1'
  try {
    await rebuildFn({
      buildPath: projectRoot,
      electronVersion,
      platform,
      arch,
      onlyModules: ['better-sqlite3'],
      force: true,
      buildFromSource: true
    })
    fs.copyFileSync(sourceBinding, targetPrebuild)
    if (cachedBinary) {
      fs.mkdirSync(nativeCacheDir, { recursive: true })
      const tempCachePath = `${cachedBinary}.tmp.${process.pid}`
      fs.copyFileSync(targetPrebuild, tempCachePath)
      fs.renameSync(tempCachePath, cachedBinary)
    }
  } finally {
    if (forceBuild === undefined) delete process.env.npm_package_config_node_gyp_force_build
    else process.env.npm_package_config_node_gyp_force_build = forceBuild
  }
}
exports.prepareNativeModulesForElectron = prepareNativeModulesForElectron

const keepPackages = (platform, arch) => {
  const platformTokens = platform === 'win32' ? ['win32', 'windows'] : [platform]
  return [
    ...packages.filter((p) => p.includes(arch) && platformTokens.some((t) => p.includes(t))),
    ...(platformOnlyPackages[platform] ?? [])
  ]
}

const assertPrebuiltPackages = (platform, arch) => {
  const missingPackages = keepPackages(platform, arch)
    .filter((p) => !p.includes('musl'))
    .filter((p) => !fs.existsSync(path.join(__dirname, '../..', 'node_modules', p)))
  if (missingPackages.length > 0) {
    throw new Error(
      `Missing prebuilt packages for ${platform}-${arch}: ${missingPackages.join(', ')}\n` +
        `Run \`rm -rf node_modules && pnpm install\` — pnpm only reads supportedArchitectures ` +
        `on a fresh install, so plain \`pnpm install\` (even --force) will not fix it.`
    )
  }
}
exports.assertPrebuiltPackages = assertPrebuiltPackages
exports.keepPackages = keepPackages

function prepareSystemSpeechHelper() {
  // System speech native helper is omitted in Cherry Studio Lite.
}
exports.prepareSystemSpeechHelper = prepareSystemSpeechHelper

const getNativeModuleFilters = (platform, arch) => {
  const keptPackages = keepPackages(platform, arch)
  return [
    ...packages.filter((name) => !keptPackages.includes(name)).map((name) => `!**/node_modules/${name}/**`),
    ...EXCLUDED_NATIVE_PACKAGES.map((name) => `!**/node_modules/${name}/**`),
    `!**/node_modules/better-sqlite3/prebuilds/!(${platform}-${arch}.node)`
  ]
}
exports.getNativeModuleFilters = getNativeModuleFilters

exports.default = async function (context) {
  const arch = context.arch === Arch.arm64 ? 'arm64' : 'x64'
  const platformName = context.packager.platform.name
  const platform = platformToArch[platformName]

  await prepareNativeModulesForElectron(context)
  buildExternalApp({ platform, arch, packaging: true })
  assertPrebuiltPackages(platform, arch)

  const excludePackages = async (packagesToExclude) => {
    const electronBuilderConfigPath = path.join(__dirname, '../..', 'electron-builder.yml')
    const electronBuilderConfig = parse(fs.readFileSync(electronBuilderConfigPath, 'utf-8'))
    const filters = [...electronBuilderConfig.files, ...packagesToExclude]
    context.packager.config.files[0].filter = filters
  }

  const currentPlatformKey = `${platform}-${arch}`
  const allBinaryPlatforms = ['darwin-arm64', 'darwin-x64', 'linux-x64', 'linux-arm64', 'win32-x64', 'win32-arm64']
  const excludeBundledBinaryFilters = allBinaryPlatforms
    .filter((p) => p !== currentPlatformKey)
    .map((p) => `!resources/binaries/${p}/**`)

  await excludePackages([...getNativeModuleFilters(platform, arch), ...excludeBundledBinaryFilters])
}
