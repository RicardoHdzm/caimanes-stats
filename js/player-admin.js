// Un admin editando el perfil de OTRO jugador desde el sitio
// (#/editar-perfil/<id>, ver js/views/editar-perfil.js). Escribe directo en
// la fila del jugador (players o fc_players): la base solo lo deja si la
// cuenta es admin (RLS con is_admin(), ver supabase/v2.sql). Sin importar
// datos de ningún deporte, para que lo usen los dos sitios.
import { getClient } from "./auth.js";

// Mezcla `changes` en el `data` del jugador (null = quitar esa llave) y
// regresa el data nuevo.
export async function adminSavePlayerFields(table, id, changes) {
  const client = getClient();
  if (!client) throw new Error("Sin conexión con la base.");
  const { data: row, error: readError } = await client.from(table).select("data").eq("id", id).single();
  if (readError) throw readError;
  const data = { ...(row?.data ?? {}) };
  for (const [key, value] of Object.entries(changes)) {
    if (value === null || value === undefined) delete data[key];
    else data[key] = value;
  }
  const { data: saved, error } = await client
    .from(table)
    .update({ data, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("id");
  if (error) throw error;
  // Sin permiso, la base no da error: simplemente no actualiza nada.
  if (!saved?.length) throw new Error("No tienes permiso para editar este jugador.");
  return data;
}
