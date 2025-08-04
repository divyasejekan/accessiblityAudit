import { createRequire } from 'module';
const require = createRequire(import.meta.url);

const includeUrls = [
  'https://www.qed42.com' // URL(s) to include full audit
];

const exclusions = [
  ['.navbar-logo-left'],
  ['.footer']
];

export async function runAxeWithOptionalExclusions(page, url) {
  const isInclude = includeUrls.includes(url);

  await page.addScriptTag({ path: require.resolve('axe-core') });

  const results = await page.evaluate(({ isInclude, exclusions }) => {
    if (isInclude) {
      return axe.run();
    } else {
      return axe.run({ exclude: exclusions });
    }
  }, { isInclude, exclusions });

  return results.violations;
}
