const APP_NAME = 'JobAssist'

function PageTitle({ page }: { page?: string }) {
  return <title>{page ? `${page} · ${APP_NAME}` : APP_NAME}</title>
}

export default PageTitle
