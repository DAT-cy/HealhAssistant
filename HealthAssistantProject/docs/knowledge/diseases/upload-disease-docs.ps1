# Tải 32 tài liệu bệnh lý lên Kho tri thức
# Dùng: powershell -ExecutionPolicy Bypass -File upload-disease-docs.ps1
# Script này dùng admin/admin (tài khoản mặc định của môi trường dev) và ghi log vào upload-results.log

Add-Type -AssemblyName System.Net.Http

$ErrorActionPreference = 'Stop'
$base = 'http://localhost:8084'
$dir = $PSScriptRoot
$logPath = Join-Path $dir 'upload-results.log'

$names = [System.IO.File]::ReadAllText((Join-Path $dir 'disease-names.json'), [System.Text.Encoding]::UTF8) | ConvertFrom-Json
$log = New-Object System.Collections.Generic.List[string]
$log.Add("Upload started: $(Get-Date -Format o)")

$client = New-Object System.Net.Http.HttpClient
$client.Timeout = [TimeSpan]::FromMinutes(10)

# --- Login ---
$loginJson = @{ username = 'admin'; password = 'admin' } | ConvertTo-Json
$loginContent = New-Object System.Net.Http.StringContent($loginJson, [System.Text.Encoding]::UTF8, 'application/json')
$loginResp = $client.PostAsync("$base/api/v1/auth/login", $loginContent).Result
$loginBody = $loginResp.Content.ReadAsStringAsync().Result
if (-not $loginResp.IsSuccessStatusCode) { throw "Login failed: $($loginResp.StatusCode) $loginBody" }
$token = ($loginBody | ConvertFrom-Json).data.token
$client.DefaultRequestHeaders.Authorization = New-Object System.Net.Http.Headers.AuthenticationHeaderValue('Bearer', $token)
$log.Add("Login OK as admin")

function Read-Utf8Response($resp) {
    $bytes = $resp.Content.ReadAsByteArrayAsync().Result
    return [System.Text.Encoding]::UTF8.GetString($bytes)
}

$okCount = 0
$failCount = 0

foreach ($d in $names) {
    foreach ($kind in @('Nutrition', 'Training')) {
        $fileName = "$($d.code)-$kind.md"
        $filePath = Join-Path $dir $fileName
        if (-not (Test-Path $filePath)) { $log.Add("MISSING $fileName"); $failCount++; continue }

        $isNutrition = $kind -eq 'Nutrition'
        $category = if ($isNutrition) { 'NUTRITION' } else { 'EXERCISE' }
        $module = if ($isNutrition) { 'NUTRITION' } else { 'TRAINING' }
        $title = if ($isNutrition) { "Dinh dưỡng cho người $($d.name)" } else { "Tập luyện cho người $($d.name)" }
        $description = if ($isNutrition) { "Hướng dẫn dinh dưỡng tham khảo cho bệnh $($d.name): nên ăn gì, nên tránh gì, mẹo thực tế và dấu hiệu cần gặp bác sĩ." } else { "Hướng dẫn tập luyện tham khảo cho bệnh $($d.name): nên tập gì, tránh gì, cường độ và khối lượng, lịch mẫu và dấu hiệu cần dừng." }

        $form = New-Object System.Net.Http.MultipartFormDataContent
        $bytes = [System.IO.File]::ReadAllBytes($filePath)
        $fileContent = New-Object System.Net.Http.ByteArrayContent(@(, $bytes))
        $fileContent.Headers.ContentType = [System.Net.Http.Headers.MediaTypeHeaderValue]::Parse('text/markdown')
        $form.Add($fileContent, 'file', $fileName)

        $fields = [ordered]@{
            title              = $title
            categoryCode       = $category
            description        = $description
            documentType       = 'GUIDELINE'
            sourceOrganization = 'Health Assistant nội bộ'
            licenseName        = 'Nội bộ'
            rightsConfirmed    = 'true'
            diseaseCode        = $d.code
            module             = $module
        }
        foreach ($k in $fields.Keys) {
            $sc = New-Object System.Net.Http.StringContent([string]$fields[$k], [System.Text.Encoding]::UTF8)
            $form.Add($sc, $k)
        }

        $resp = $client.PostAsync("$base/api/v1/admin/knowledge", $form).Result
        $body = Read-Utf8Response $resp
        if (-not $resp.IsSuccessStatusCode) {
            $log.Add("FAIL upload $fileName :: $($resp.StatusCode) :: $body")
            $failCount++
            continue
        }
        $docId = ($body | ConvertFrom-Json).data.id

        $emptyContent = New-Object System.Net.Http.StringContent('')
        $reviewResp = $client.PostAsync("$base/api/v1/admin/knowledge/$docId/review?action=APPROVE", $emptyContent).Result
        $reviewBody = Read-Utf8Response $reviewResp
        if (-not $reviewResp.IsSuccessStatusCode) {
            $log.Add("FAIL approve $fileName (id=$docId) :: $($reviewResp.StatusCode) :: $reviewBody")
            $failCount++
            continue
        }

        $getResp = $client.GetAsync("$base/api/v1/admin/knowledge/$docId").Result
        $getBody = Read-Utf8Response $getResp
        $doc = ($getBody | ConvertFrom-Json).data
        $log.Add("OK $fileName id=$docId status=$($doc.status) disease=$($doc.diseaseCode) category=$($doc.categoryCode)")
        $okCount++
    }
}

$log.Add("Done. OK=$okCount FAIL=$failCount")
$log.Add("Finished: $(Get-Date -Format o)")
[System.IO.File]::WriteAllLines($logPath, $log, (New-Object System.Text.UTF8Encoding($false)))
Write-Output "OK=$okCount FAIL=$failCount log=$logPath"
