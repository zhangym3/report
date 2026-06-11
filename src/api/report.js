import request from '@/utils/request'

const reportApi = import.meta.env.VITE_APP_REPORT_API || '/report'

export function getDashboardOverview() {
  return request({
    url: reportApi + '/dashboard/overview',
    method: 'get'
  })
}

export function listDataSources(params) {
  return request({
    url: reportApi + '/datasource/list',
    method: 'get',
    params
  })
}

export function saveDataSource(data) {
  return request({
    url: reportApi + '/datasource',
    method: data.id ? 'put' : 'post',
    data
  })
}

export function testDataSource(data) {
  return request({
    url: reportApi + '/datasource/test',
    method: 'post',
    data
  })
}

export function listDimDefines(params) {
  return request({
    url: reportApi + '/dim/list',
    method: 'get',
    params
  })
}

export function saveDimDefine(data) {
  return request({
    url: reportApi + '/dim',
    method: data.dimId ? 'put' : 'post',
    data
  })
}

export function updateDimDefineValid(dimId, isValid) {
  return request({
    url: reportApi + `/dim/${dimId}/valid`,
    method: 'put',
    params: { isValid }
  })
}

export function listDimOptions(dimId, params) {
  return request({
    url: reportApi + `/dim/${dimId}/options`,
    method: 'get',
    params
  })
}

export function listReportDatasets(params) {
  return request({
    url: reportApi + '/dataset/list',
    method: 'get',
    params
  })
}

export function getReportDataset(id) {
  return request({
    url: reportApi + `/dataset/${id}`,
    method: 'get'
  })
}

export function saveDataset(data) {
  return request({
    url: reportApi + '/dataset',
    method: data.id ? 'put' : 'post',
    data
  })
}

export function parseDataset(data) {
  return request({
    url: reportApi + '/dataset/parse',
    method: 'post',
    data
  })
}

export function parseDatasetSqlParams(data) {
  return request({
    url: reportApi + '/dataset/sql/parse-params',
    method: 'post',
    data
  })
}

export function previewDatasetSql(data) {
  return request({
    url: reportApi + '/dataset/sql/preview',
    method: 'post',
    data
  })
}

export function saveDatasetFields(datasetCode, data) {
  return request({
    url: reportApi + `/dataset/${datasetCode}/fields`,
    method: 'put',
    data
  })
}

export function saveDatasetParams(datasetCode, data) {
  return request({
    url: reportApi + `/dataset/${datasetCode}/params`,
    method: 'put',
    data
  })
}

export function listReportTemplates(params) {
  return request({
    url: reportApi + '/template/list',
    method: 'get',
    params
  })
}

export function saveTemplate(data) {
  return request({
    url: reportApi + '/template',
    method: data.id ? 'put' : 'post',
    data
  })
}

export function deleteTemplate(id) {
  return request({
    url: reportApi + `/template/${id}`,
    method: 'delete'
  })
}

export function publishTemplate(templateCode) {
  return request({
    url: reportApi + `/template/${templateCode}/publish`,
    method: 'post',
  })
}

export function batchPublishTemplates(templateCodes) {
  return request({
    url: reportApi + '/template/publish/batch',
    method: 'post',
    data: { templateCodes }
  })
}export function validateTemplatePublish(templateCode) {
  return request({
    url: reportApi + `/template/${templateCode}/publish/validate`,
    method: 'get'
  })
}

export function getTemplateMenuLink(templateCode) {
  return request({
    url: reportApi + `/template/${templateCode}/menu-link`,
    method: 'get'
  })
}

export function getTemplateDesign(templateCode) {
  return request({
    url: reportApi + `/template/${templateCode}/design`,
    method: 'get'
  })
}

export function getTemplateDesignSchema(templateCode) {
  return request({
    url: reportApi + `/template/${templateCode}/design/schema`,
    method: 'get'
  })
}

export function saveTemplateDesign(templateCode, data) {
  return request({
    url: reportApi + `/template/${templateCode}/design`,
    method: 'post',
    data
  })
}

export function previewTemplateDesign(templateCode, data) {
  return request({
    url: reportApi + `/template/${templateCode}/design/preview`,
    method: 'post',
    data
  })
}

export function previewAnalysisTemplateDesign(templateCode, data) {
  return request({
    url: reportApi + `/template/${templateCode}/design/preview/analysis`,
    method: 'post',
    data
  })
}

export function previewAnalysisDrillDetailTemplateDesign(templateCode, data) {
  return request({
    url: reportApi + `/template/${templateCode}/design/preview/analysis/drill-detail`,
    method: 'post',
    data
  })
}

export function queryReport(data) {
  return request({
    url: reportApi + '/query',
    method: 'post',
    data
  })
}

export function queryAnalysisReport(data) {
  return request({
    url: reportApi + '/query/analysis',
    method: 'post',
    data
  })
}

export function queryAnalysisDrillDetail(data) {
  return request({
    url: reportApi + '/query/analysis/drill-detail',
    method: 'post',
    data
  })
}

export function exportReportCsv(data) {
  return request({
    url: reportApi + '/query/export/csv',
    method: 'post',
    data,
    responseType: 'blob',
    timeout: 120000
  })
}

export function listQueryableTemplates() {
  return request({
    url: reportApi + '/query/templates',
    method: 'get'
  })
}

export function getQueryableTemplateSchema(templateCode) {
  return request({
    url: reportApi + `/query/templates/${templateCode}/schema`,
    method: 'get'
  })
}

export function listQueryAudits(params) {
  return request({
    url: reportApi + '/query/audit/list',
    method: 'get',
    params
  })
}

export function listDrilldowns(params) {
  return request({
    url: reportApi + '/drilldown/list',
    method: 'get',
    params
  })
}

export function saveDrilldown(data) {
  return request({
    url: reportApi + '/drilldown',
    method: data.id ? 'put' : 'post',
    data
  })
}

export function deleteDrilldown(id) {
  return request({
    url: reportApi + `/drilldown/${id}`,
    method: 'delete'
  })
}

export function executeDrilldown(data) {
  return request({
    url: reportApi + '/drilldown/execute',
    method: 'post',
    data
  })
}

export function getKnowledgeDocument(templateCode, versionNo) {
  return request({
    url: reportApi + `/knowledge/${templateCode}/${versionNo}`,
    method: 'get'
  })
}

export function listPendingKnowledge(params) {
  return request({
    url: reportApi + '/knowledge/pending',
    method: 'get',
    params
  })
}

export function resyncKnowledge(templateCode, versionNo) {
  const suffix = versionNo ? `/${versionNo}/resync` : '/resync'
  return request({
    url: reportApi + `/knowledge/${encodeURIComponent(templateCode)}${suffix}`,
    method: 'post'
  })
}

export function resyncPendingKnowledge() {
  return request({
    url: reportApi + '/knowledge/pending/resync',
    method: 'post'
  })
}
export function listAiTemplates() {
  return request({
    url: reportApi + '/ai-metadata/templates',
    method: 'get'
  })
}

export function getAiTemplateSchema(templateCode) {
  return request({
    url: reportApi + `/ai-metadata/templates/${templateCode}/schema`,
    method: 'get'
  })
}

export function matchAiTemplates(data) {
  return request({
    url: reportApi + '/ai-metadata/match',
    method: 'post',
    data
  })
}
