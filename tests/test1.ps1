$tenantId = "11c74ebc-1873-49e2-9f88-5cc9cd20758d"
$clientId = "dfa17401-e62a-42a7-bcc9-1db55b85422f"
$clientSecret = "gzf8Q~.P2bgf.5OXV5ABFbcHKCegG4f7ZQIn2cXL"
$scope = "api://a0467501-8a03-4f0a-bfb0-51150f733586/.default"

$body = @{
  client_id     = $clientId
  client_secret = $clientSecret
  scope         = $scope
  grant_type    = "client_credentials"
}

$tokenResponse = Invoke-RestMethod `
  -Method Post `
  -Uri "https://login.microsoftonline.com/$tenantId/oauth2/v2.0/token" `
  -ContentType "application/x-www-form-urlencoded" `
  -Body $body

$accessToken = $tokenResponse.access_token


# -----------------------------------------
# $email = "a.rslanahmad656@gmail.com"

# $guestResponse = Invoke-RestMethod `
#   -Method Get `
#   -Uri "http://localhost:3000/api/guests/by-email/$email" `
#   -Headers @{ Authorization = "Bearer $accessToken" }

# $guestResponse
# -----------------------------------------

# ----------------------------
# $payload = @{
#   email = "ar.slanahmad656@gmail.com"
#   displayName = "Test User 2"
#   redirectUrl = "http://localhost:3000/post-invite"
#   sendInvitationMessage = $true
#   roleValues = @("RealApp.Viewer")
# } | ConvertTo-Json -Depth 5

# $inviteResponse = Invoke-RestMethod `
#   -Method Post `
#   -Uri "http://localhost:3000/api/guests/invite" `
#   -Headers @{
#     Authorization = "Bearer $accessToken"
#     "Content-Type" = "application/json"
#   } `
#   -Body $payload

#   $inviteResponse
# ----------------------------

$roleResponse = Invoke-RestMethod `
  -Method Get `
  -Uri "http://localhost:3000/api/target-app/roles" `
  -Headers @{ Authorization = "Bearer $accessToken" }

$roleResponse