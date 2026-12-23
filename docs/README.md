# Mocha Docs: Built on Astro Starlight

This is the current Mocha documentation website, hosted at [mochajs.org](https://mochajs.org) and built with [Astro Starlight](https://starlight.astro.build).

> For details on the legacy site, see [https://github.com/mochajs/docs-legacy](https://github.com/mochajs/docs-legacy).

## Preview the new site

To run this site:

```shell
cd docs
npm i
npm run generate
npm run dev
```

## Upgrade dependencies

To upgrade Astro, use:

```sh
npx @astrojs/upgrade
```

To upgrade a particular transitive dependency:

```sh
npm update --package-lock-only __package_name__
```

e.g.

```sh
npm update --package-lock-only fast-uri
```
