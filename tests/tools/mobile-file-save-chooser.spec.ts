import { test, expect, type Page } from "@playwright/test";

async function prepareMobileShare(page: Page, canShare = true) {
  await page.addInitScript((shareSupported) => {
    Object.defineProperty(navigator, "userAgent", { configurable: true, get: () => "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148" });
    Object.defineProperty(navigator, "canShare", { configurable: true, value: () => shareSupported });
    Object.defineProperty(navigator, "share", { configurable: true, value: async () => undefined });
  }, canShare);
}

async function clickDownloadLink(page: Page, name: string, contentType: string) {
  await page.route("**/test-download/**", (route) => route.fulfill({ status: 200, contentType, body: "arquivo de teste" }));
  await page.evaluate(({ name }) => {
    const link = document.createElement("a");
    link.href = "/test-download/arquivo";
    link.download = name;
    document.body.append(link);
    link.click();
  }, { name });
  await expect(page.getByRole("dialog", { name: "Como salvar este arquivo?" })).toBeVisible();
}

test("PDF com compartilhamento disponível mostra somente a ação de compartilhar", async ({ page }) => {
  await prepareMobileShare(page);
  await page.goto("/ferramentas/montar-pdf-para-impressao");
  await clickDownloadLink(page, "documento.pdf", "application/pdf");
  await expect(page.getByRole("button", { name: "Compartilhar ou salvar em Arquivos" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Baixar arquivo" })).toHaveCount(0);
});

test("arquivos não PDF preservam as duas opções de salvamento", async ({ page }) => {
  await prepareMobileShare(page);
  await page.goto("/ferramentas/montar-pdf-para-impressao");
  await clickDownloadLink(page, "imagem.png", "image/png");
  await expect(page.getByRole("button", { name: "Compartilhar ou salvar em Arquivos" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Baixar arquivo" })).toBeVisible();
});

test("PDF mantém o download alternativo quando o aparelho não oferece compartilhamento", async ({ page }) => {
  await prepareMobileShare(page, false);
  await page.goto("/ferramentas/montar-pdf-para-impressao");
  await clickDownloadLink(page, "documento.pdf", "application/pdf");
  await expect(page.getByRole("button", { name: "Compartilhar ou salvar em Arquivos" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Baixar arquivo" })).toBeVisible();
});
