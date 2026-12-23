import { HardHat, MapPin } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { ProjectProgressItem } from '@/mock/mockDashboardData';

interface ProjectProgressChartCardProps {
  title?: string;
  description?: string;
  projects: ProjectProgressItem[];
}

export function ProjectProgressChartCard({
  title = 'Construction Project Progress',
  description = 'Active developments and completion status',
  projects,
}: ProjectProgressChartCardProps) {
  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <HardHat className="h-4 w-4 text-secondary" />
          <CardTitle>{title}</CardTitle>
        </div>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {projects.map((project) => (
          <div key={project.id} className="space-y-1.5 rounded-lg border border-border bg-background p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-foreground">{project.name}</p>
                <p className="flex items-center gap-1 text-xs text-muted-foreground">
                  <MapPin className="h-3 w-3 text-secondary" />
                  {project.location} • {project.phase}
                </p>
              </div>
              <div className="text-right">
                <p className="font-display text-sm font-bold text-primary tabular-nums">
                  {project.progress}%
                </p>
                <p className="text-[11px] text-muted-foreground">{project.budget}</p>
              </div>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${project.progress}%` }}
              />
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
