const form = document.querySelector("#probe");
const input = document.querySelector("#access");
const result = document.querySelector("#result");
const button = form.querySelector("button");
form.addEventListener("submit", async event => {
  event.preventDefault();
  const code = input.value;
  input.value = "";
  if (!/^[a-f0-9]{64}$/.test(code)) {result.textContent = "Code temporaire invalide.";return;}
  result.textContent = "Vérification en cours…";
  button.disabled = true;
  try {
    const response = await fetch("/api/merchant", {method:"POST",headers:{Authorization:"Bearer "+code},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(20000)});
    const {ok,code:outcome} = await response.json();
    result.textContent = response.ok && ok === true && outcome === "merchant_connected" ? "Compte marchand reconnu. Configuration Lightning seule. Aucun paiement lancé." :
      outcome === "onchain_configured" ? "Compte reconnu ; les paiements on-chain sont activés sur cette intégration." :
      outcome === "merchant_unreachable" ? "Sattle n’a pas confirmé le compte marchand." :
      outcome === "configuration_incomplete" ? "Configuration du pilote incomplète." : "Test non autorisé ou expiré.";
  } catch { result.textContent = "Le pilote n’a pas répondu."; }
  finally {button.disabled = false;}
});
