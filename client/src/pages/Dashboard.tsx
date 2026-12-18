import { Fragment, lazy, Suspense, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../components/layout/Navbar'
import PageTitle from '../components/layout/PageTitle'
import Modal from '../components/ui/Modal'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import ApplicationForm from '../components/applications/ApplicationForm'
import StatusSelect from '../components/applications/StatusSelect'
import JobDescriptionPanel from '../components/applications/JobDescriptionPanel'
import CvBar from '../components/cvs/CvBar'
import { apiRequest } from '../api'
import { useAuth } from '../context/useAuth'
import type { Application } from '../types'

const StatsPanel = lazy(() => import('../components/stats/StatsPanel'))

function Dashboard() {
  const { user } = useAuth()
  const [applications, setApplications] = useState<Application[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<Application | 'new' | null>(null)
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [prepCount, setPrepCount] = useState(0)
  const [pendingDelete, setPendingDelete] = useState<Application | null>(null)

  useEffect(() => {
    apiRequest<Application[]>('/api/applications')
      .then(setApplications)
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Something went wrong')
      })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    apiRequest<{ count: number }>('/api/interview-preps/count')
      .then((result) => setPrepCount(result.count))
      .catch((err: unknown) => console.error(err))
  }, [])

  const showInterviewPrep = prepCount > 0 || applications.some((application) => application.status === 'interview')

  function upsertByUpdatedAt(current: Application[], application: Application): Application[] {
    const exists = current.some((a) => a.id === application.id)
    const next = exists
      ? current.map((a) => (a.id === application.id ? application : a))
      : [application, ...current]
    return next.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }

  function handleSaved(application: Application) {
    setApplications((current) => upsertByUpdatedAt(current, application))
    setEditing(null)
  }

  function handleApplicationUpdated(application: Application) {
    setApplications((current) => upsertByUpdatedAt(current, application))
  }

  async function handleDelete(application: Application) {
    await apiRequest(`/api/applications/${application.id}`, { method: 'DELETE' })
    setApplications((current) => current.filter((a) => a.id !== application.id))
    setExpandedId((current) => (current === application.id ? null : current))
    setPendingDelete(null)
  }

  return (
    <div className="flex min-h-screen flex-col">
      <PageTitle page="Dashboard" />
      <Navbar />

      <div className="p-8">
        <h1 className="text-3xl font-bold">{user ? `Hi, ${user.firstName}` : 'Dashboard'}</h1>

        <CvBar />

        <div className="mt-6 flex justify-end gap-3">
          {showInterviewPrep && (
            <Link
              to="/interview-prep"
              className="rounded-lg border border-teal-600 px-4 py-2 font-semibold text-teal-700 hover:bg-teal-50"
            >
              Interview prep
            </Link>
          )}
          <button
            type="button"
            onClick={() => setEditing('new')}
            className="rounded-lg bg-linear-to-br from-cyan-500 to-teal-600 px-4 py-2 font-semibold text-white hover:opacity-90"
          >
            Add application
          </button>
        </div>

        {error && (
          <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
        )}

        <div className="mt-6 rounded-xl bg-linear-to-br from-cyan-500 to-teal-600 p-6 text-white shadow-sm">
          {loading ? (
            <p>Loading applications...</p>
          ) : error ? null : applications.length === 0 ? (
            <p>No applications yet. Add your first one to get started.</p>
          ) : (
            <div className="max-h-[32rem] overflow-y-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="sticky top-0 z-10 bg-linear-to-br from-cyan-500 to-teal-600/50 backdrop-blur-md">
                  <tr className="border-b border-white/30">
                    <th className="w-8 py-2 pr-2">
                      <span className="sr-only">Details</span>
                    </th>
                    <th className="py-2 pr-4 font-medium">Title</th>
                    <th className="py-2 pr-4 font-medium">Company</th>
                    <th className="py-2 pr-4 font-medium">Recruiter</th>
                    <th className="py-2 pr-4 font-medium">Source Website</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 pr-4 font-medium">Applied on</th>
                    <th className="py-2 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {applications.map((application) => {
                    const expanded = expandedId === application.id
                    return (
                      <Fragment key={application.id}>
                        <tr className="border-b border-white/20">
                          <td className="py-3 pr-2">
                            <button
                              type="button"
                              onClick={() => setExpandedId(expanded ? null : application.id)}
                              aria-expanded={expanded}
                              aria-label={`${expanded ? 'Hide' : 'Show'} job description for ${application.title}`}
                              className="w-6 font-medium text-white hover:opacity-80"
                            >
                              {expanded ? '▾' : '▸'}
                            </button>
                          </td>
                          <td className="py-3 pr-4">{application.title}</td>
                          <td className="py-3 pr-4">{application.company}</td>
                          <td className="py-3 pr-4">{application.recruiter ? application.recruiter : 'N/A'}</td>
                          <td className="py-3 pr-4">{application.sourceWebsite ? application.sourceWebsite : 'N/A'}</td>
                          <td className="py-3 pr-4">
                            <StatusSelect application={application} onChange={handleApplicationUpdated} />
                          </td>
                          <td className="py-3 pr-4">{application.appliedOn ?? '—'}</td>
                          <td className="py-3">
                            <button
                              type="button"
                              onClick={() => setEditing(application)}
                              className="mr-3 font-medium text-white hover:underline"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDelete(application)}
                              className="font-medium text-red-200 hover:underline"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                        {expanded && (
                          <tr className="border-b border-white/20">
                            <td colSpan={8} className="pb-4 pl-8">
                              <JobDescriptionPanel
                                application={application}
                                onChange={handleApplicationUpdated}
                              />
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {!loading && !error && (
          <Suspense fallback={<p className="mt-8 text-sm text-slate-600">Loading stats...</p>}>
            <StatsPanel applications={applications} />
          </Suspense>
        )}
      </div>

      {editing && (
        <Modal
          title={editing === 'new' ? 'Add application' : 'Edit application'}
          onClose={() => setEditing(null)}
        >
          <ApplicationForm
            initial={editing === 'new' ? undefined : editing}
            onSaved={handleSaved}
          />
        </Modal>
      )}

      {pendingDelete && (
        <ConfirmDialog
          title="Delete application?"
          message={
            <>
              <span className="font-semibold">
                {pendingDelete.title} at {pendingDelete.company}
              </span>{' '}
              and its job description and status history will be permanently deleted.
            </>
          }
          onConfirm={() => handleDelete(pendingDelete)}
          onCancel={() => setPendingDelete(null)}
        />
      )}
    </div>
  )
}

export default Dashboard
