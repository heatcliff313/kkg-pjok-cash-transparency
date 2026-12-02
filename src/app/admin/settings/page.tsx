import { ReportsExporter } from "./reports-exporter";
import { SettingsManager } from "./settings-manager";

export default function SettingsPage() {
  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header>
        <p className="text-sm font-semibold text-brand-navy">Area Pengurus</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-text-primary">
          Pengaturan &amp; Export
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-text-secondary">
          Atur nominal iuran untuk pencatatan pembayaran berikutnya dan unduh
          laporan LPJ.
        </p>
      </header>

      <div className="mt-8 grid gap-6">
        <SettingsManager />
        <ReportsExporter />
      </div>
    </main>
  );
}
