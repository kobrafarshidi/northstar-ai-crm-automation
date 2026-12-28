import ComingSoon from '../../components/ComingSoon';
import CRMWorkspace from '../../components/CRMWorkspace';

const activeSections = ['leads', 'crm', 'tasks', 'pipeline', 'activities'] as const;
const plannedSections = ['workflows', 'agents', 'campaigns', 'analytics', 'integrations', 'settings'] as const;

export function generateStaticParams() {
  return [...activeSections, ...plannedSections].map((section) => ({ section }));
}

export default async function SectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if ((activeSections as readonly string[]).includes(section)) {
    return <CRMWorkspace section={section as typeof activeSections[number]} />;
  }
  if ((plannedSections as readonly string[]).includes(section)) return <ComingSoon section={section} />;
  return <ComingSoon section="workflows" />;
}
