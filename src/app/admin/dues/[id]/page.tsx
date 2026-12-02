import { MemberDuesDetail } from "../../../anggota/[id]/member-dues-detail";
import {
  fetchMemberDuesInitialData,
  getReportYear,
} from "../../../anggota/[id]/member-dues-data";

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ year?: string | string[] }>;
};

export default async function AdminMemberDuesDetailPage(
  props: PageProps,
) {
  const [{ id }, query] = await Promise.all([
    props.params,
    props.searchParams,
  ]);
  const year = getReportYear(query.year);
  const initialData = await fetchMemberDuesInitialData(id, year);

  return (
    <MemberDuesDetail
      backHref={`/admin/dues?year=${year}`}
      initialData={initialData}
      memberId={id}
      year={year}
    />
  );
}
