import { Link } from 'react-router-dom'
import { useProjects } from '../hooks/useProjects'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

export function Home() {
  const { data: projects, isLoading } = useProjects()

  if (isLoading) return <div className="p-8 text-muted-foreground">Loading...</div>

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold">Projects</h1>
        <Button asChild>
          <Link to="/new">New Project</Link>
        </Button>
      </div>

      {!projects?.length ? (
        <div className="text-center py-24 text-muted-foreground">
          <p className="text-lg">No projects yet.</p>
          <p className="mt-2">Create your first project to get started.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {projects.map(project => (
            <Card key={project.id} className="hover:shadow-md transition-shadow">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>{project.title}</CardTitle>
                  <Badge variant={project.status === 'active' ? 'default' : 'secondary'}>
                    {project.status}
                  </Badge>
                </div>
                <CardDescription className="line-clamp-2">{project.rawBrief}</CardDescription>
                <div className="flex gap-2 mt-2">
                  <Link to={`/projects/${project.id}/board`} className="text-sm text-primary hover:underline">
                    Board
                  </Link>
                  <Link to={`/projects/${project.id}/roadmap`} className="text-sm text-primary hover:underline">
                    Roadmap
                  </Link>
                </div>
              </CardHeader>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
