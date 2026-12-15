(() => {
  const form = document.querySelector("#login-form");
  const input = document.querySelector("#kitchen-password");
  const button = document.querySelector("#login-button");
  const feedback = document.querySelector("#login-feedback");

  fetch("/api/auth/me").then((response) => response.json()).then((data) => {
    if (data.authenticated) window.location.replace("/cocina.html");
  }).catch(() => {});

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    button.disabled = true;
    button.textContent = "Ingresando…";
    feedback.textContent = "";
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: input.value })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "No se pudo ingresar. Intentá otra vez.");
      window.location.replace("/cocina.html");
    } catch (error) {
      feedback.textContent = error.message || "No se pudo conectar. Revisá internet e intentá otra vez.";
      input.select();
      button.disabled = false;
      button.textContent = "Entrar a Cocina";
    }
  });
})();
