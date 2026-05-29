defmodule FirefliesWeb.FirefliesLive do
  use FirefliesWeb, :live_view

  @defaults %{
    population: 80,
    period: 1500,
    coupling: 5,
    flash_radius: 120,
    speed: 50,
    turn_rate: 20,  # → /10 = 2.0 rad/s
    sync_model: "pulse",
    neighbor_mode: "radius",
    knn_k: 7,
    beta: 20,       # → /10  = 2.0  (FA attractiveness β₀)
    absorption: 10  # → /1e5 = 1e-4 (FA light absorption γ)
  }

  def mount(_params, _session, socket) do
    {:ok, assign(socket, @defaults)}
  end

  def handle_event("update-params", params, socket) do
    updated = %{
      population:    parse_int(params["population"], socket.assigns.population),
      period:        parse_int(params["period"], socket.assigns.period),
      coupling:      parse_int(params["coupling"], socket.assigns.coupling),
      flash_radius:  parse_int(params["flash_radius"], socket.assigns.flash_radius),
      speed:         parse_int(params["speed"], socket.assigns.speed),
      turn_rate:     parse_int(params["turn_rate"], socket.assigns.turn_rate),
      sync_model:    Map.get(params, "sync_model", socket.assigns.sync_model),
      neighbor_mode: Map.get(params, "neighbor_mode", socket.assigns.neighbor_mode),
      knn_k:         parse_int(params["knn_k"], socket.assigns.knn_k),
      beta:          parse_int(params["beta"], socket.assigns.beta),
      absorption:    parse_int(params["absorption"], socket.assigns.absorption)
    }

    socket =
      socket
      |> assign(updated)
      |> push_event("update-params", %{
        population:   updated.population,
        period:       updated.period,
        coupling:     updated.coupling / 100.0,
        flashRadius:  updated.flash_radius,
        speed:        updated.speed,
        turnRate:     updated.turn_rate / 10.0,
        syncModel:    updated.sync_model,
        neighborMode: updated.neighbor_mode,
        knnK:         updated.knn_k,
        beta:         updated.beta / 10.0,
        absorption:   updated.absorption / 100_000.0
      })

    {:noreply, socket}
  end

  def handle_event("reset", _params, socket) do
    {:noreply, push_event(socket, "reset", %{})}
  end

  defp parse_int(value, default) when is_binary(value) do
    case Integer.parse(value) do
      {n, _} -> n
      :error -> default
    end
  end

  defp parse_int(_, default), do: default
end
