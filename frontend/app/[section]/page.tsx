import CRMWorkspace from '../../components/CRMWorkspace';
import OperationalSection from '../../components/OperationalSection';

const activeSections = ['leads', 'crm', 'tasks', 'pipeline', 'activities'] as const;
const operationalSections = ['workflows', 'agents', 'campaigns', 'analytics', 'integrations', 'settings'] as const;

export function generateStaticParams() {
  return [...activeSections, ...operationalSections].map((section) => ({ section }));
}

export default async function SectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if ((activeSections as readonly string[]).includes(section)) {
    return <CRMWorkspace section={section as typeof activeSections[number]} />;
  }
  if ((operationalSections as readonly string[]).includes(section)) {
    return <OperationalSection section={section as typeof operationalSections[number]} />;
  }
  return <OperationalSection section="workflows" />;
}
