import TaskDetails from '../../../components/TaskDetails';

export default async function TaskPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TaskDetails id={id} />;
}
