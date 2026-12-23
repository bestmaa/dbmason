use std::{
    io::{BufRead, BufReader, Error, Read, Result, Write},
    net::TcpStream,
    time::Duration,
};
pub fn probe() -> Result<()> {
    let public = super::origin(true)?;
    let (_, host) = public.split_once("://").ok_or(Error::other("Invalid origin"))?;
    let timeout = Duration::from_secs(2);
    let mut stream = TcpStream::connect_timeout(&([127, 0, 0, 1], 39150).into(), timeout)?;
    stream.set_read_timeout(Some(timeout))?;
    stream.set_write_timeout(Some(timeout))?;
    write!(stream, "GET /api/health HTTP/1.1\r\nHost: {host}\r\nConnection: close\r\n\r\n")?;
    let mut status = String::new();
    BufReader::new(stream.take(128)).read_line(&mut status)?;
    if status != "HTTP/1.1 200 OK\r\n" {
        return Err(Error::other("Unavailable"));
    }
    Ok(())
}
