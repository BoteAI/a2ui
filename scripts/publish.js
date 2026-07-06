#!/usr/bin/env node

const {
  getGitHead,
  isValidVersion,
  resolvePkgDir,
  listShortPackageNames,
  preparePackage,
  restorePackage,
  buildPackage,
  publishPackage,
  readPkgJson,
  resolvePublishOptions,
} = require('./publish-utils');

function printUsage() {
  console.error('Usage: yarn pub <package-name> <version> [options]');
  console.error('');
  console.error('Examples:');
  console.error('  yarn pub a2ui-render 0.1.1');
  console.error('  yarn pub a2ui-custom-kit 0.2.0-beta.1 --tag beta');
  console.error('  yarn pub a2ui-render 0.0.2 --dry-run');
  console.error('  yarn pub a2ui-render 0.0.2 --skip-build');
  console.error('');
  console.error('Options:');
  console.error('  --skip-build   跳过构建，直接发布（需已有最新 dist）');
  console.error('  --dry-run      仅演练 npm publish，不实际上传');
  console.error('  --tag <name>   npm dist-tag；预发布版本自动识别，如 beta');
  console.error('');
  console.error('Available packages:');
  listShortPackageNames().forEach((n) => console.error(`  - ${n}`));
}

function parseArgs(argv) {
  const positional = [];
  const options = {
    skipBuild: false,
    dryRun: false,
    tag: undefined,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];

    if (arg === '--skip-build') {
      options.skipBuild = true;
      continue;
    }
    if (arg === '--dry-run') {
      options.dryRun = true;
      continue;
    }
    if (arg === '--tag') {
      options.tag = argv[i + 1];
      i += 1;
      continue;
    }
    if (arg.startsWith('-')) {
      throw new Error(`未知参数: ${arg}`);
    }

    positional.push(arg);
  }

  return { positional, options };
}

function main() {
  let parsed;

  try {
    parsed = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`❌ ${error.message}`);
    printUsage();
    process.exit(1);
  }

  const { positional, options } = parsed;
  const pkgName = positional[0];
  const version = positional[1];

  if (!pkgName || !version) {
    printUsage();
    process.exit(1);
  }

  const pkgDir = resolvePkgDir(pkgName);
  if (!pkgDir) {
    console.error(`❌ Unknown package: ${pkgName}`);
    console.error('Available:', listShortPackageNames().join(', '));
    process.exit(1);
  }

  if (!isValidVersion(version)) {
    console.error(`❌ Invalid version: ${version}`);
    process.exit(1);
  }

  let gitHead;
  try {
    gitHead = getGitHead();
  } catch (_) {
    console.error('❌ Failed to get git HEAD. Make sure you are in a git repository.');
    process.exit(1);
  }

  const publishOptions = resolvePublishOptions(version, options);
  const { pkgJson } = readPkgJson(pkgDir);
  console.log(`\n📦 ${pkgJson.name}: ${pkgJson.version} → ${version}`);
  console.log(`🔖 gitHead: ${gitHead}`);
  if (publishOptions.dryRun) {
    console.log('🧪 dry-run 模式，不会实际上传到 npm');
  }
  if (publishOptions.tag) {
    console.log(`🏷️  dist-tag: ${publishOptions.tag}`);
  } else {
    console.log('🏷️  dist-tag: latest');
  }
  console.log('');

  let snapshot;

  try {
    if (!publishOptions.skipBuild) {
      buildPackage(pkgDir);
    }

    snapshot = preparePackage(pkgDir, version, gitHead);
    publishPackage(pkgDir, publishOptions);
    console.log(`\n✅ ${publishOptions.dryRun ? 'Dry-run OK' : 'Published'} ${pkgJson.name}@${version}\n`);

    if (publishOptions.dryRun) {
      console.log('↩️  dry-run 结束，已回滚 package.json 版本变更');
      restorePackage(pkgDir, snapshot);
    }
  } catch (error) {
    console.error(`\n❌ 发布失败: ${error.message || error}`);
    if (snapshot) {
      console.error('↩️  正在回滚 package.json ...');
      restorePackage(pkgDir, snapshot);
    }
    process.exit(1);
  }
}

main();
