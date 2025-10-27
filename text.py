def iniciar_sesion(pin):
    conn = bd.get_connection()
    cur = conn.cursor()

    # Buscar la sesión por PIN
    cur.execute("""
        SELECT sj.id
        FROM sesiones_juego sj
        JOIN cuestionarios c ON c.id = sj.cuestionario_id
        WHERE c.pin = %s AND sj.estado = 'esperando'
    """, (pin,))
    row = cur.fetchone()

    if not row:
        cur.close()
        conn.close()
        return jsonify({"success": False, "error": "No se encontró la sesión"})

    sesion_id = row[0]

    # Cambiar estado a "en_progreso"
    cur.execute("""
        UPDATE sesiones_juego
        SET estado = 'en_progreso', fecha_inicio = NOW()
        WHERE id = %s
    """, (sesion_id,))
    conn.commit()

    cur.close()
    conn.close()

    return jsonify({"success": True})