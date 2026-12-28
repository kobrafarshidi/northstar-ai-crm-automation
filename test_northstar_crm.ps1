[CmdletBinding()]
param(
    [string]$BaseUrl = 'http://localhost:8000',
    [string]$FrontendBaseUrl = 'http://localhost:3000'
)

$ErrorActionPreference = 'Stop'
$script:Results = New-Object System.Collections.Generic.List[object]
$script:ApiKey = $null
$script:WebhookSecret = $null
$script:Created = @{ company = $null; contact = $null; lead = $null; task = $null }
$script:InitialOutboxIds = @()

function Read-EnvValue {
    param([string]$Name, [string]$FilePath)
    if (-not (Test-Path -LiteralPath $FilePath)) { return $null }
    $prefix = "$Name="
    $line = Get-Content -LiteralPath $FilePath | Where-Object { $_.StartsWith($prefix) } | Select-Object -First 1
    if ($null -eq $line) { return $null }
    return $line.Substring($prefix.Length).Trim().Trim('"').Trim("'")
}

function Invoke-CrmApi {
    param(
        [Parameter(Mandatory)][ValidateSet('GET','POST','PATCH','DELETE')][string]$Method,
        [Parameter(Mandatory)][string]$Path,
        [object]$Body,
        [hashtable]$ExtraHeaders = @{},
        [switch]$NoAuth
    )

    $headers = @{}
    if (-not $NoAuth) { $headers['X-API-Key'] = $script:ApiKey }
    foreach ($key in $ExtraHeaders.Keys) { $headers[$key] = $ExtraHeaders[$key] }

    $uri = $BaseUrl.TrimEnd('/') + $Path
    $invoke = @{ Uri = $uri; Method = $Method; Headers = $headers; TimeoutSec = 30; ErrorAction = 'Stop' }
    if ($PSBoundParameters.ContainsKey('Body')) {
        $invoke['ContentType'] = 'application/json'
        $invoke['Body'] = ConvertTo-Json -InputObject $Body -Depth 20 -Compress
    }
    return Invoke-RestMethod @invoke
}

function Invoke-FrontendProxy {
    param([Parameter(Mandatory)][string]$Path)
    $uri = $FrontendBaseUrl.TrimEnd('/') + '/api/backend/' + $Path.TrimStart('/')
    return Invoke-RestMethod -Uri $uri -Method GET -TimeoutSec 30 -ErrorAction Stop
}

function Invoke-Test {
    param([string]$Name, [scriptblock]$Action)
    try {
        $data = & $Action
        $script:Results.Add([pscustomobject]@{ Test = $Name; Result = 'PASS'; Detail = '' })
        Write-Host "[PASS] $Name" -ForegroundColor Green
        return [pscustomobject]@{ Passed = $true; Data = $data }
    }
    catch {
        $message = $_.Exception.Message
        $script:Results.Add([pscustomobject]@{ Test = $Name; Result = 'FAIL'; Detail = $message })
        Write-Host "[FAIL] $Name" -ForegroundColor Red
        Write-Host "       $message" -ForegroundColor Yellow
        return [pscustomobject]@{ Passed = $false; Data = $null }
    }
}

function Require-Test {
    param([object]$Result, [string]$Name)
    if (-not $Result.Passed) { throw "Test stopped at: $Name. Fix this failure and run the test script again." }
    return $Result.Data
}

$root = (Get-Location).Path
$envPath = Join-Path $root '.env'
$script:ApiKey = Read-EnvValue -Name 'API_KEY' -FilePath $envPath
$script:WebhookSecret = Read-EnvValue -Name 'N8N_SHARED_SECRET' -FilePath $envPath

if ([string]::IsNullOrWhiteSpace($script:ApiKey)) {
    throw 'API_KEY was not found in the root .env file. Run this script from the project root.'
}

$runTag = (Get-Date).ToString('yyyyMMdd-HHmmss') + '-' + [guid]::NewGuid().ToString('N').Substring(0,6)
$companyName = "CRM Validation Company $runTag"
$contactName = "CRM Validation Contact $runTag"
$leadName = "CRM Validation Lead $runTag"
$taskTitle = "CRM Validation Task $runTag"
$idempotencyKey = "crm-validation-$runTag"
$eventId = [guid]::NewGuid().ToString()

Write-Host "`nNorthstar CRM API validation" -ForegroundColor Cyan
Write-Host "Backend URL: $BaseUrl"
Write-Host "Frontend URL: $FrontendBaseUrl"
Write-Host 'API key: loaded from .env (value hidden)' -ForegroundColor DarkGray
Write-Host 'The script creates clearly named test records, soft-deletes them, and acknowledges test outbox events.' -ForegroundColor DarkGray

try {
    $r = Invoke-Test 'Health endpoint' { Invoke-RestMethod -Uri ($BaseUrl.TrimEnd('/') + '/health') -TimeoutSec 20 -ErrorAction Stop }
    $health = Require-Test $r 'Health endpoint'
    if ($health.status -ne 'ok' -or $health.database -ne 'connected') { throw 'Health endpoint did not report database=connected.' }

    $r = Invoke-Test 'API rejects request without API key' {
        $accepted = $false
        try {
            Invoke-RestMethod -Uri ($BaseUrl.TrimEnd('/') + '/api/dashboard') -TimeoutSec 20 -ErrorAction Stop | Out-Null
            $accepted = $true
        } catch {
            $code = $null
            if ($_.Exception.Response -and $_.Exception.Response.StatusCode) { $code = [int]$_.Exception.Response.StatusCode }
            if ($code -ne 401) { throw "Expected HTTP 401, received $code. $($_.Exception.Message)" }
        }
        if ($accepted) { throw 'Endpoint unexpectedly accepted a request without an API key.' }
        return 'HTTP 401 as expected'
    }
    Require-Test $r 'API rejects request without API key' | Out-Null

    $r = Invoke-Test 'Dashboard API' { Invoke-CrmApi -Method GET -Path '/api/dashboard' }
    $dashboard = Require-Test $r 'Dashboard API'

    $r = Invoke-Test 'List leads (unfiltered; NULL filters)' { Invoke-CrmApi -Method GET -Path '/api/leads' }
    Require-Test $r 'List leads (unfiltered; NULL filters)' | Out-Null

    $r = Invoke-Test 'List companies (unfiltered; NULL query)' { Invoke-CrmApi -Method GET -Path '/api/companies' }
    Require-Test $r 'List companies (unfiltered; NULL query)' | Out-Null

    $r = Invoke-Test 'List contacts (unfiltered; NULL filters)' { Invoke-CrmApi -Method GET -Path '/api/contacts' }
    Require-Test $r 'List contacts (unfiltered; NULL filters)' | Out-Null

    $r = Invoke-Test 'List tasks (unfiltered; NULL filters)' { Invoke-CrmApi -Method GET -Path '/api/tasks' }
    Require-Test $r 'List tasks (unfiltered; NULL filters)' | Out-Null

    $r = Invoke-Test 'List activities (unfiltered; NULL filter)' { Invoke-CrmApi -Method GET -Path '/api/activities' }
    Require-Test $r 'List activities (unfiltered; NULL filter)' | Out-Null

    $r = Invoke-Test 'Sales pipeline endpoint' {
        $data = Invoke-CrmApi -Method GET -Path '/api/pipeline'
        if (@($data.stages).Count -ne 7) { throw 'Pipeline did not return all 7 lead stages.' }
        $data
    }
    Require-Test $r 'Sales pipeline endpoint' | Out-Null

    $r = Invoke-Test 'n8n integration information endpoint' { Invoke-CrmApi -Method GET -Path '/api/integration/n8n-info' }
    Require-Test $r 'n8n integration information endpoint' | Out-Null

    # Verify that Next.js proxy routes used by CRMWorkspace can reach FastAPI.
    $r = Invoke-Test 'Frontend proxy: leads' { Invoke-FrontendProxy -Path 'leads' }
    Require-Test $r 'Frontend proxy: leads' | Out-Null
    $r = Invoke-Test 'Frontend proxy: companies' { Invoke-FrontendProxy -Path 'companies' }
    Require-Test $r 'Frontend proxy: companies' | Out-Null
    $r = Invoke-Test 'Frontend proxy: contacts' { Invoke-FrontendProxy -Path 'contacts' }
    Require-Test $r 'Frontend proxy: contacts' | Out-Null
    $r = Invoke-Test 'Frontend proxy: tasks' { Invoke-FrontendProxy -Path 'tasks' }
    Require-Test $r 'Frontend proxy: tasks' | Out-Null
    $r = Invoke-Test 'Frontend proxy: activities' { Invoke-FrontendProxy -Path 'activities' }
    Require-Test $r 'Frontend proxy: activities' | Out-Null
    $r = Invoke-Test 'Frontend proxy: pipeline' { Invoke-FrontendProxy -Path 'pipeline' }
    Require-Test $r 'Frontend proxy: pipeline' | Out-Null

    $r = Invoke-Test 'Read initial Outbox queue' { Invoke-CrmApi -Method GET -Path '/api/integrations/outbox?limit=200' }
    $initialOutbox = Require-Test $r 'Read initial Outbox queue'
    $script:InitialOutboxIds = @($initialOutbox | ForEach-Object { $_.event_id })

    # Company CRUD
    $companyBody = @{ name = $companyName; website = 'https://northstar-validation.invalid'; industry = 'Software testing'; email = 'company@northstar-validation.invalid'; phone = '+10000000001'; notes = 'Temporary automated CRM validation record.' }
    $r = Invoke-Test 'Create company' { Invoke-CrmApi -Method POST -Path '/api/companies' -Body $companyBody }
    $company = Require-Test $r 'Create company'
    $script:Created.company = [int]$company.id

    $encodedCompany = [uri]::EscapeDataString($companyName)
    $r = Invoke-Test 'Search companies by name' {
        $rows = Invoke-CrmApi -Method GET -Path "/api/companies?q=$encodedCompany"
        if (-not (@($rows | Where-Object { $_.id -eq $script:Created.company }).Count)) { throw 'Created company was not found by search.' }
        $rows
    }
    Require-Test $r 'Search companies by name' | Out-Null

    $r = Invoke-Test 'Update company' { Invoke-CrmApi -Method PATCH -Path "/api/companies/$($script:Created.company)" -Body @{ industry = 'Updated software testing' } }
    Require-Test $r 'Update company' | Out-Null

    # Contact CRUD
    $contactBody = @{ full_name = $contactName; email = 'contact@northstar-validation.invalid'; phone = '+10000000002'; job_title = 'Operations Manager'; company_id = $script:Created.company; notes = 'Temporary automated CRM validation record.' }
    $r = Invoke-Test 'Create contact linked to company' { Invoke-CrmApi -Method POST -Path '/api/contacts' -Body $contactBody }
    $contact = Require-Test $r 'Create contact linked to company'
    $script:Created.contact = [int]$contact.id

    $r = Invoke-Test 'Filter contacts by company_id and search' {
        $data = Invoke-CrmApi -Method GET -Path "/api/contacts?company_id=$($script:Created.company)&q=$([uri]::EscapeDataString($contactName))"
        if (-not (@($data | Where-Object { $_.id -eq $script:Created.contact }).Count)) { throw 'Created contact was not found using company filter.' }
        $data
    }
    Require-Test $r 'Filter contacts by company_id and search' | Out-Null

    $r = Invoke-Test 'Update contact' { Invoke-CrmApi -Method PATCH -Path "/api/contacts/$($script:Created.contact)" -Body @{ job_title = 'Senior Operations Manager' } }
    Require-Test $r 'Update contact' | Out-Null

    # Lead CRUD + Idempotency
    $leadBody = @{ full_name = $leadName; email = 'lead@northstar-validation.invalid'; phone = '+10000000003'; company = $companyName; company_id = $script:Created.company; contact_id = $script:Created.contact; source = 'manual'; message = 'Temporary test lead for CRM API validation.' }
    $r = Invoke-Test 'Create lead with Idempotency-Key' {
        Invoke-CrmApi -Method POST -Path '/api/leads' -Body $leadBody -ExtraHeaders @{ 'Idempotency-Key' = $idempotencyKey }
    }
    $lead = Require-Test $r 'Create lead with Idempotency-Key'
    $script:Created.lead = [int]$lead.id

    $r = Invoke-Test 'Idempotency: repeated lead creation returns same lead' {
        $again = Invoke-CrmApi -Method POST -Path '/api/leads' -Body $leadBody -ExtraHeaders @{ 'Idempotency-Key' = $idempotencyKey }
        if ([int]$again.id -ne $script:Created.lead) { throw 'Repeated Idempotency-Key created a different lead.' }
        $again
    }
    Require-Test $r 'Idempotency: repeated lead creation returns same lead' | Out-Null

    $r = Invoke-Test 'Search and filter leads (q/status/priority)' {
        $path = '/api/leads?q=' + [uri]::EscapeDataString($leadName) + '&status=new&priority=unscored'
        $rows = Invoke-CrmApi -Method GET -Path $path
        if (-not (@($rows | Where-Object { $_.id -eq $script:Created.lead }).Count)) { throw 'Created lead was not found with the combined filters.' }
        $rows
    }
    Require-Test $r 'Search and filter leads (q/status/priority)' | Out-Null

    $r = Invoke-Test 'Get lead detail' {
        $data = Invoke-CrmApi -Method GET -Path "/api/leads/$($script:Created.lead)"
        if ([int]$data.lead.id -ne $script:Created.lead) { throw 'Lead detail returned an unexpected record.' }
        $data
    }
    Require-Test $r 'Get lead detail' | Out-Null

    $r = Invoke-Test 'Update lead status and priority' {
        Invoke-CrmApi -Method PATCH -Path "/api/leads/$($script:Created.lead)" -Body @{ status = 'qualified'; priority = 'high'; assigned_to = 'CRM Validation User' }
    }
    Require-Test $r 'Update lead status and priority' | Out-Null

    $analysisBody = @{ lead_score = 87; priority = 'high'; customer_need = 'CRM automation validation'; budget = 4500; purchase_timeline = 'Next month'; ai_summary = 'Temporary validation summary; not a real AI assessment.'; recommended_action = 'Schedule a human-reviewed discovery call.' }
    $r = Invoke-Test 'Save structured lead analysis' { Invoke-CrmApi -Method POST -Path "/api/leads/$($script:Created.lead)/analysis" -Body $analysisBody }
    Require-Test $r 'Save structured lead analysis' | Out-Null

    # Activity history
    $r = Invoke-Test 'Create lead activity' {
        Invoke-CrmApi -Method POST -Path "/api/leads/$($script:Created.lead)/activities" -Body @{ activity_type = 'note'; description = 'Automated CRM validation note.' }
    }
    Require-Test $r 'Create lead activity' | Out-Null

    $r = Invoke-Test 'List activities filtered by lead_id' {
        $rows = Invoke-CrmApi -Method GET -Path "/api/activities?lead_id=$($script:Created.lead)"
        if (-not (@($rows | Where-Object { $_.lead_id -eq $script:Created.lead }).Count)) { throw 'Activity was not found for the test lead.' }
        $rows
    }
    Require-Test $r 'List activities filtered by lead_id' | Out-Null

    $r = Invoke-Test 'Lead detail includes activity history' {
        $data = Invoke-CrmApi -Method GET -Path "/api/leads/$($script:Created.lead)"
        if (@($data.activities).Count -lt 1) { throw 'Lead detail did not include the activity just created.' }
        $data
    }
    Require-Test $r 'Lead detail includes activity history' | Out-Null

    # Tasks CRUD
    $dueAt = (Get-Date).ToUniversalTime().AddDays(3).ToString('o')
    $taskBody = @{ title = $taskTitle; description = 'Temporary automated CRM validation task.'; lead_id = $script:Created.lead; due_at = $dueAt; priority = 'high'; status = 'pending'; assigned_to = 'CRM Validation User' }
    $r = Invoke-Test 'Create task linked to lead' { Invoke-CrmApi -Method POST -Path '/api/tasks' -Body $taskBody }
    $task = Require-Test $r 'Create task linked to lead'
    $script:Created.task = [int]$task.id

    $r = Invoke-Test 'Filter tasks by status and lead_id' {
        $rows = Invoke-CrmApi -Method GET -Path "/api/tasks?status=pending&lead_id=$($script:Created.lead)"
        if (-not (@($rows | Where-Object { $_.id -eq $script:Created.task }).Count)) { throw 'Created task was not found using task filters.' }
        $rows
    }
    Require-Test $r 'Filter tasks by status and lead_id' | Out-Null

    $r = Invoke-Test 'Update task status' { Invoke-CrmApi -Method PATCH -Path "/api/tasks/$($script:Created.task)" -Body @{ status = 'in_progress'; priority = 'medium' } }
    Require-Test $r 'Update task status' | Out-Null

    $r = Invoke-Test 'Soft-delete task' { Invoke-CrmApi -Method DELETE -Path "/api/tasks/$($script:Created.task)" }
    Require-Test $r 'Soft-delete task' | Out-Null
    $script:Created.task = $null

    # Pipeline and audit
    $r = Invoke-Test 'Pipeline reflects qualified test lead' {
        $data = Invoke-CrmApi -Method GET -Path '/api/pipeline'
        if (-not (@($data.leads | Where-Object { $_.id -eq $script:Created.lead -and $_.status -eq 'qualified' }).Count)) { throw 'Qualified test lead was not present in pipeline.' }
        $data
    }
    Require-Test $r 'Pipeline reflects qualified test lead' | Out-Null

    $r = Invoke-Test 'Audit log contains lead operations' {
        $rows = Invoke-CrmApi -Method GET -Path "/api/audit-logs?entity_type=lead&entity_id=$($script:Created.lead)&limit=100"
        if (@($rows).Count -lt 2) { throw 'Expected lead audit records were not found.' }
        $rows
    }
    Require-Test $r 'Audit log contains lead operations' | Out-Null

    # Inbound webhook idempotency
    $eventHeaders = @{}
    if (-not [string]::IsNullOrWhiteSpace($script:WebhookSecret)) { $eventHeaders['X-Webhook-Secret'] = $script:WebhookSecret }
    $eventBody = @{ event_id = $eventId; event_type = 'crm.validation'; payload = @{ source = 'northstar-test-script'; lead_id = $script:Created.lead; run_tag = $runTag } }

    $r = Invoke-Test 'Receive inbound event' { Invoke-CrmApi -Method POST -Path '/api/events' -Body $eventBody -ExtraHeaders $eventHeaders }
    $firstEvent = Require-Test $r 'Receive inbound event'
    if ($firstEvent.duplicate) { throw 'First event submission was unexpectedly marked duplicate.' }

    $r = Invoke-Test 'Inbound event idempotency: duplicate is detected' {
        $secondEvent = Invoke-CrmApi -Method POST -Path '/api/events' -Body $eventBody -ExtraHeaders $eventHeaders
        if (-not $secondEvent.duplicate) { throw 'Repeated event_id was not marked as duplicate.' }
        $secondEvent
    }
    Require-Test $r 'Inbound event idempotency: duplicate is detected' | Out-Null

    # n8n outbox is checked now; cleanup events will be acknowledged in finally.
    $r = Invoke-Test 'Outbox contains events generated by CRM operations' {
        $rows = Invoke-CrmApi -Method GET -Path '/api/integrations/outbox?limit=200'
        $newRows = @($rows | Where-Object { $script:InitialOutboxIds -notcontains $_.event_id })
        if ($newRows.Count -lt 4) { throw "Expected multiple new Outbox events; found $($newRows.Count)." }
        $newRows
    }
    Require-Test $r 'Outbox contains events generated by CRM operations' | Out-Null

    # Cleanup records using soft delete, preserving audit trail.
    foreach ($entity in @('task','lead','contact','company')) {
        $id = $script:Created[$entity]
        if ($null -ne $id) {
            switch ($entity) {
                'task' { $path = "/api/tasks/$id" }
                'lead' { $path = "/api/leads/$id" }
                'contact' { $path = "/api/contacts/$id" }
                'company' { $path = "/api/companies/$id" }
            }
            $cleanup = Invoke-Test "Cleanup test $entity (soft delete)" { Invoke-CrmApi -Method DELETE -Path $path }
            Require-Test $cleanup "Cleanup test $entity (soft delete)" | Out-Null
            $script:Created[$entity] = $null
        }
    }

    $r = Invoke-Test 'Outbox acknowledgement endpoint' {
        $pending = Invoke-CrmApi -Method GET -Path '/api/integrations/outbox?limit=200'
        $newPending = @($pending | Where-Object { $script:InitialOutboxIds -notcontains $_.event_id })
        if ($newPending.Count -eq 0) { throw 'No newly generated test events were pending for acknowledgement.' }
        $ack = Invoke-CrmApi -Method POST -Path ("/api/integrations/outbox/" + [uri]::EscapeDataString($newPending[0].event_id) + '/ack')
        if (-not $ack.acknowledged) { throw 'Outbox acknowledgement did not return acknowledged=true.' }
        $ack
    }
    Require-Test $r 'Outbox acknowledgement endpoint' | Out-Null

    # Acknowledge any remaining pending events created by this test run.
    $pending = Invoke-CrmApi -Method GET -Path '/api/integrations/outbox?limit=200'
    $newPending = @($pending | Where-Object { $script:InitialOutboxIds -notcontains $_.event_id })
    foreach ($event in $newPending) {
        try { Invoke-CrmApi -Method POST -Path ("/api/integrations/outbox/" + [uri]::EscapeDataString($event.event_id) + '/ack') | Out-Null } catch { }
    }

    Write-Host "`nAll planned API validation steps completed." -ForegroundColor Cyan
}
catch {
    Write-Host "`n[STOP] Validation stopped: $($_.Exception.Message)" -ForegroundColor Yellow
}
finally {
    # Best-effort cleanup if a test fails part way through.
    foreach ($entity in @('task','lead','contact','company')) {
        $id = $script:Created[$entity]
        if ($null -ne $id) {
            switch ($entity) {
                'task' { $path = "/api/tasks/$id" }
                'lead' { $path = "/api/leads/$id" }
                'contact' { $path = "/api/contacts/$id" }
                'company' { $path = "/api/companies/$id" }
            }
            try { Invoke-CrmApi -Method DELETE -Path $path | Out-Null } catch { }
            $script:Created[$entity] = $null
        }
    }
}

Write-Host "`n===== TEST SUMMARY =====" -ForegroundColor Cyan
$script:Results | Format-Table -AutoSize
$passed = @($script:Results | Where-Object { $_.Result -eq 'PASS' }).Count
$failed = @($script:Results | Where-Object { $_.Result -eq 'FAIL' }).Count
Write-Host "Passed: $passed   Failed: $failed" -ForegroundColor Cyan
if ($failed -gt 0) { exit 1 }
