[CmdletBinding()]
param([ValidatePattern('^[A-Z0-9]+$')][string]$Key='WDA6387')
$ErrorActionPreference='Stop'
$BaseUrl='https://ownerclan-sales-agent.onrender.com'
$Session=New-Object Microsoft.PowerShell.Commands.WebRequestSession
function Invoke-OwnerclanCheck {
    param([ValidateSet('login','naver/status','inspect-key','trial-register')][string]$Route,[hashtable]$Data)
    $bytes=[Text.Encoding]::UTF8.GetBytes(($Data | ConvertTo-Json -Depth 12 -Compress))
    $headers=@{'X-Ownerclan-Request'='1';Origin=$BaseUrl}
    Write-Host "[POST] /ownerclan/$Route"
    $res=Invoke-WebRequest -UseBasicParsing -Uri "$BaseUrl/ownerclan/$Route" -WebSession $Session -Method Post -Body $bytes -ContentType 'application/json; charset=utf-8' -Headers $headers -TimeoutSec 150 -MaximumRedirection 0
    $json=[Text.Encoding]::UTF8.GetString($res.RawContentStream.ToArray())
    return ($json | ConvertFrom-Json -ErrorAction Stop)
}
$Admin=Read-Host '대시보드 관리자 ID'
$Secure=Read-Host '대시보드 비밀번호' -AsSecureString
$Cred=[System.Management.Automation.PSCredential]::new($Admin,$Secure)
try {
    $null=Invoke-OwnerclanCheck 'login' @{username=$Admin;password=$Cred.GetNetworkCredential().Password}
} catch { throw '대시보드 로그인 실패. 관리자 계정과 서버 주소를 확인하세요.' }
finally { $Cred=$null; $Secure.Dispose() }
$Status=Invoke-OwnerclanCheck 'naver/status' @{}
$Status | Select-Object -Property @('connected','writes','persistent','guard','total') | Format-List

if (!$Status.connected -or !$Status.writes -or !($Status.persistent -or $Status.guard)) { throw '등록 설정 확인 필요' }
$Key=$Key.ToUpperInvariant()
$x=Invoke-OwnerclanCheck 'inspect-key' @{key=$Key}
if ($x.key -cne $Key -or !$x.sale) {throw '상품 확인 실패'}
Write-Host "$Key $($x.name) / $($x.sale)원 / 관리코드 OC_$Key"
Write-Host '실제 상품 1건 생성 요청. 재고 0, 전시 중지, 네이버쇼핑 등록 해제. 고시 누락 시 반려될 수 있습니다.'
Write-Host '성공 시 상품이 남으며 같은 코드의 재등록은 차단됩니다. 판매 전 고시와 배송 조건을 확인하세요.'
if ((Read-Host "실행하려면 $Key 입력, 취소는 Enter") -cne $Key) {return}
try {
    $r=Invoke-OwnerclanCheck 'trial-register' @{key=$Key;settings=@{keyword=$Key;limit=1;scan_limit=5};approved=$true;expected_cost=$x.cost;expected_sale=$x.sale;metadata=@{}}
} catch {
    $msg=$_.ErrorDetails.Message
    if (!$msg -and $_.Exception.Response) {
        $stream=$_.Exception.Response.GetResponseStream()
        if ($stream.CanSeek) {$stream.Position=0}
        $msg=[IO.StreamReader]::new($stream,[Text.Encoding]::UTF8).ReadToEnd()
    }
    if (!$msg) {$msg=$_.Exception.Message}
    Write-Warning $msg
    throw "등록 미확인. 시간 초과나 응답 오류 시 재시도 전 판매자센터에서 OC_$Key 검색"
}
$r | Format-List *
if ($r.state -ne 'CREATED_VERIFIED') {throw "등록 또는 상태 확인 미완료. 재실행 금지. 판매자센터에서 OC_$Key 확인"}
Write-Host "실제 등록 및 품절·전시중지 확인 완료. 원상품번호 $($r.originProductNo)"
