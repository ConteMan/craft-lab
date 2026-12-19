export default {
  worker: {
    name: "craft-lab",
    compatibilityDate: "2026-12-19",
    workersDev: false,
    domains: ["craftlab.conteman.com"],
    assets: {
      htmlHandling: "drop-trailing-slash",
      notFoundHandling: "404-page",
    },
  },
};
