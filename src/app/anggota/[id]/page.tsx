import { Navbar } from "../../../components/navbar";
import { MemberDuesDetail } from "./member-dues-detail";
import {
  fetchMemberDuesInitialData,
  getReportYear,
} from "./member-dues-data";

export default async function MemberDuesDetailPage({
  params,
  searchParams,
}: PageProps<"/anggota/[id]">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const year = getReportYear(query.year);
  const initialData = await fetchMemberDuesInitialData(id, year);

  return (
    <>
      <Navbar />
      <MemberDuesDetail
        backHref="/"
        initialData={initialData}
        memberId={id}
        year={year}
      />
    </>
  );
}
