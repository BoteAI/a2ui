const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');

const PACKAGE_MAP = {
  'a2ui-render': 'packages/a2ui-render',
  'a2ui-custom-kit': 'packages/a2ui-custom-kit',
  'a2ui-comp-preset': 'packages/a2ui-comp-preset',
  '@boteai/a2ui-render': 'packages/a2ui-render',
  '@boteai/a2ui-custom-kit': 'packages/a2ui-custom-kit',
  '@boteai/a2ui-comp-preset': 'packages/a2ui-comp-preset',
};

/** 按 npm 依赖顺序发布 */
const PUBLISH_ORDER = [
  'packages/a2ui-custom-kit',
  'packages/a2ui-render',
  'packages/a2ui-comp-preset',
];

/** 发布目标 registry，避免 yarn 脚本注入 registry.yarnpkg.com */
const NPM_REGISTRY = 'https://registry.npmjs.org/';

function getPublishEnv() {
  const npmrcPath = path.join(rootDir, '.npmrc');
  if (!fs.existsSync(npmrcPath)) {
    throw new Error('未找到根目录 .npmrc，请配置 registry 与 _authToken');
  }

  return {
    ...process.env,
    npm_config_registry: NPM_REGISTRY,
    npm_config_userconfig: npmrcPath,
    // 国内访问 npmjs 上传大包时易超时，适当放宽
    npm_config_fetch_timeout: '300000',
    npm_config_fetch_retries: '5',
  };
}

function getGitHead() {
  return execSync('git rev-parse HEAD', { cwd: rootDir }).toString().trim();
}

function readPkgJson(pkgDir) {
  const pkgJsonPath = path.join(rootDir, pkgDir, 'package.json');
  return {
    pkgJsonPath,
    pkgJson: JSON.parse(fs.readFileSync(pkgJsonPath, 'utf-8')),
  };
}

function writePkgJson(pkgJsonPath, pkgJson) {
  fs.writeFileSync(pkgJsonPath, `${JSON.stringify(pkgJson, null, 2)}\n`);
}

function isValidVersion(version) {
  return /^\d+\.\d+\.\d+(-[\w.]+)?$/.test(version);
}

/** 预发布版本自动使用 prerelease 标识作为 dist-tag，如 0.0.2-beta.1 → beta */
function getDefaultDistTag(version) {
  const match = version.match(/^\d+\.\d+\.\d+-([^.]+)/);
  return match ? match[1] : undefined;
}

function resolvePublishOptions(version, options = {}) {
  const resolved = { ...options };
  if (!resolved.tag) {
    const defaultTag = getDefaultDistTag(version);
    if (defaultTag) {
      resolved.tag = defaultTag;
    }
  }
  return resolved;
}

function resolvePkgDir(name) {
  return PACKAGE_MAP[name];
}

function listShortPackageNames() {
  return Object.keys(PACKAGE_MAP).filter((n) => !n.startsWith('@'));
}

function syncInternalDependencies(pkgJson, version) {
  const deps = pkgJson.dependencies;
  if (!deps) return;

  if (deps['@boteai/a2ui-custom-kit']) {
    deps['@boteai/a2ui-custom-kit'] = `^${version}`;
  }
  if (deps['@boteai/a2ui-render']) {
    deps['@boteai/a2ui-render'] = `^${version}`;
  }
  if (deps['@boteai/a2ui-comp-preset']) {
    deps['@boteai/a2ui-comp-preset'] = `^${version}`;
  }
}

function preparePackage(pkgDir, version, gitHead) {
  const { pkgJsonPath, pkgJson } = readPkgJson(pkgDir);
  const snapshot = JSON.parse(JSON.stringify(pkgJson));

  console.log(`📦 ${pkgJson.name}: ${pkgJson.version} → ${version}`);

  pkgJson.version = version;
  pkgJson.gitHead = gitHead;
  syncInternalDependencies(pkgJson, version);
  writePkgJson(pkgJsonPath, pkgJson);

  return snapshot;
}

function restorePackage(pkgDir, snapshot) {
  const { pkgJsonPath } = readPkgJson(pkgDir);
  writePkgJson(pkgJsonPath, snapshot);
}

function buildPackages() {
  console.log('\n🔨 Building @boteai/* packages ...\n');
  execSync('yarn build:comp', { cwd: rootDir, stdio: 'inherit' });
}

function buildPackage(pkgDir) {
  const { pkgJson } = readPkgJson(pkgDir);
  console.log(`\n🔨 Building ${pkgJson.name} ...\n`);
  execSync(`yarn lerna run build --scope ${pkgJson.name} --stream`, {
    cwd: rootDir,
    stdio: 'inherit',
  });
}

function publishPackage(pkgDir, options = {}) {
  const { dryRun = false, tag } = options;
  const { pkgJson } = readPkgJson(pkgDir);
  const distDir = path.join(rootDir, pkgDir, 'dist');

  if (!fs.existsSync(distDir)) {
    throw new Error(`${pkgJson.name} 缺少 dist 目录，请先执行构建`);
  }

  const args = [
    'npm publish',
    '--access public',
    `--registry ${NPM_REGISTRY}`,
  ];

  if (tag) {
    args.push(`--tag ${tag}`);
  }
  if (dryRun) {
    args.push('--dry-run');
  }

  const publishCmd = args.join(' ');
  const publishEnv = getPublishEnv();
  const maxAttempts = dryRun ? 1 : 3;
  let lastError;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      if (attempt > 1) {
        console.log(`\n🔁 网络超时，第 ${attempt}/${maxAttempts} 次重试发布 ...\n`);
      }

      execSync(publishCmd, {
        cwd: path.join(rootDir, pkgDir),
        stdio: 'inherit',
        env: publishEnv,
      });

      return pkgJson;
    } catch (error) {
      lastError = error;
      const message = String(error.message || error);
      const isRetryable = /ETIMEDOUT|ECONNRESET|ECONNREFUSED|socket hang up/i.test(message);

      if (!isRetryable || attempt === maxAttempts) {
        throw error;
      }

      const waitSec = attempt * 5;
      console.log(`\n⚠️  发布网络异常，${waitSec}s 后重试 ...`);
      execSync(`sleep ${waitSec}`);
    }
  }

  throw lastError;
}

module.exports = {
  rootDir,
  PACKAGE_MAP,
  PUBLISH_ORDER,
  getGitHead,
  readPkgJson,
  writePkgJson,
  isValidVersion,
  getDefaultDistTag,
  resolvePublishOptions,
  resolvePkgDir,
  listShortPackageNames,
  preparePackage,
  restorePackage,
  buildPackages,
  buildPackage,
  publishPackage,
};
