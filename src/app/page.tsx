import { Navbar } from "../components/navbar";
import { getInitialTransparencyData } from "./public-transparency-data";
import { PublicTransparencyView } from "./public-transparency-view";

export const revalidate = 60;

type HomePageProps = {
  searchParams: Promise<{ year?: string | string[] }>;
};

function getReportYear(value: string | string[] | undefined) {
  const rawYear = Array.isArray(value) ? value[0] : value;
  const year = Number(rawYear);
  return Number.isInteger(year) && year >= 1900 && year <= 9999
    ? year
    : new Date().getFullYear();
}

export default async function Home({ searchParams }: HomePageProps) {
  const query = await searchParams;
  const year = getReportYear(query.year);
  const initialData = await getInitialTransparencyData(year);
  return (
    <>
      <Navbar />
      <PublicTransparencyView initialData={initialData} />
    </>
  );
}
